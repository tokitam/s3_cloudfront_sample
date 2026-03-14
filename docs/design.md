# 詳細設計書: S3 + CloudFront 静的ウェブサイト

作成日: 2026-03-13

---

## 1. 概要

S3 に静的コンテンツをホスティングし、CloudFront 経由で HTTPS カスタムドメインで公開する構成。

| 項目 | 値 |
|------|-----|
| ドメイン | `tokita202603.com` |
| URL | `https://tokita202603.com` |
| S3 バケット名 | `tokita-s3-cloudfront-website-20260313` |
| リージョン | `ap-northeast-1` (東京) |
| コンテンツ | `html/` 以下 |

---

## 2. アーキテクチャ

```
ユーザー
  │
  │ HTTPS (443)
  ▼
[Route 53 / DNS]
  │ A レコード (Alias) または CNAME
  │ tokita202603.com → CloudFront ドメイン
  ▼
[CloudFront ディストリビューション]
  │ ・カスタムドメイン: tokita202603.com
  │ ・ACM 証明書 (us-east-1)
  │ ・HTTP → HTTPS リダイレクト
  │ ・OAC (Origin Access Control)
  ▼
[S3 バケット]
  tokita-s3-cloudfront-website-20260313
  ・静的ウェブサイトホスティング: 無効
  ・パブリックアクセス: すべてブロック
  ・OAC 経由のアクセスのみ許可
```

---

## 3. S3 バケット設計

### 3.1 バケット設定

| 設定項目 | 値 |
|----------|-----|
| バケット名 | `tokita-s3-cloudfront-website-20260313` |
| リージョン | `ap-northeast-1` |
| 静的ウェブサイトホスティング | **無効** (CloudFront OAC を使うため) |
| パブリックアクセスのブロック | **すべてブロック** |
| バージョニング | 無効 (任意で有効化可) |
| 暗号化 | SSE-S3 (デフォルト) |

> **注意**: CloudFront OAC を使う場合、S3 の静的ウェブサイトホスティングを有効にする必要はない。OAC は S3 REST API エンドポイントを使用する。

### 3.2 バケットポリシー

CloudFront OAC からのアクセスのみ許可する。

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowCloudFrontServicePrincipal",
      "Effect": "Allow",
      "Principal": {
        "Service": "cloudfront.amazonaws.com"
      },
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::tokita-s3-cloudfront-website-20260313/*",
      "Condition": {
        "StringEquals": {
          "AWS:SourceArn": "arn:aws:cloudfront::<ACCOUNT_ID>:distribution/<DISTRIBUTION_ID>"
        }
      }
    }
  ]
}
```

> `<ACCOUNT_ID>` と `<DISTRIBUTION_ID>` は CloudFront ディストリビューション作成後に設定する。

### 3.3 コンテンツ構成

```
tokita-s3-cloudfront-website-20260313/
└── index.html          (html/index.html をアップロード)
```

アップロードコマンド:
```bash
aws s3 sync html/ s3://tokita-s3-cloudfront-website-20260313/ \
  --delete \
  --cache-control "max-age=86400"
```

---

## 4. ACM 証明書設計

CloudFront にカスタムドメインで HTTPS を使うため、**us-east-1 (バージニア北部)** リージョンで証明書を発行する必要がある。

| 設定項目 | 値 |
|----------|-----|
| リージョン | `us-east-1` (**必須**) |
| ドメイン名 | `tokita202603.com` |
| 追加ドメイン | `www.tokita202603.com` (任意) |
| 検証方法 | DNS 検証 |

### DNS 検証手順

ACM がリクエスト後に表示する CNAME レコードを、ドメインの DNS に追加する。

```
名前: _xxxx.tokita202603.com
タイプ: CNAME
値:  _yyyy.acm-validations.aws.
```

---

## 5. CloudFront ディストリビューション設計

### 5.1 基本設定

| 設定項目 | 値 |
|----------|-----|
| オリジン | S3 バケット (REST API エンドポイント) |
| オリジンアクセス | OAC (Origin Access Control) |
| デフォルトルートオブジェクト | `index.html` |
| HTTP バージョン | HTTP/2 (HTTP/3 も有効化推奨) |
| IPv6 | 有効 |

### 5.2 OAC (Origin Access Control)

| 設定項目 | 値 |
|----------|-----|
| 名前 | `tokita-s3-cloudfront-oac` |
| オリジンタイプ | S3 |
| 署名動作 | 常に署名 |
| 署名プロトコル | SigV4 |

### 5.3 キャッシュ動作 (デフォルト)

| 設定項目 | 値 |
|----------|-----|
| ビューワープロトコルポリシー | **Redirect HTTP to HTTPS** |
| 許可する HTTP メソッド | GET, HEAD |
| キャッシュポリシー | CachingOptimized (AWS マネージド) |
| オリジンリクエストポリシー | なし |
| Compress objects automatically | 有効 |

### 5.4 カスタムドメイン・SSL 設定

| 設定項目 | 値 |
|----------|-----|
| 代替ドメイン名 (CNAME) | `tokita202603.com` |
| カスタム SSL 証明書 | ACM 証明書 (us-east-1 で発行したもの) |
| セキュリティポリシー | TLSv1.2_2021 |

### 5.5 カスタムエラーページ

SPA や 404 対応のため以下を設定する。

| HTTP エラーコード | レスポンスページパス | HTTP レスポンスコード |
|-------------------|---------------------|----------------------|
| 403 | `/index.html` | 200 |
| 404 | `/index.html` | 200 |

---

## 6. DNS 設定

ドメイン `tokita202603.com` の DNS に以下のレコードを追加する。

| タイプ | 名前 | 値 |
|--------|------|----|
| CNAME | `tokita202603.com` | `<CloudFront ドメイン>.cloudfront.net` |

> Route 53 を使っている場合は A レコードの Alias として設定することが推奨。
> 外部 DNS の場合は CNAME レコードを使用する。
> Apex ドメイン (`tokita202603.com`) に CNAME は設定できないDNS プロバイダもあるため、その場合は ALIAS / ANAME レコードを利用する。

---

## 7. 作業手順サマリー

```
1. ACM 証明書のリクエスト (us-east-1)
   └─ DNS 検証レコードを DNS に追加 → 検証完了待ち

2. S3 バケット作成
   ├─ パブリックアクセスブロック: すべて有効
   └─ 静的ウェブサイトホスティング: 無効

3. CloudFront OAC 作成

4. CloudFront ディストリビューション作成
   ├─ オリジン: S3 (OAC 経由)
   ├─ デフォルトルートオブジェクト: index.html
   ├─ ビューワープロトコル: HTTP → HTTPS リダイレクト
   └─ カスタムドメイン + ACM 証明書の設定

5. S3 バケットポリシー設定
   └─ CloudFront OAC からの s3:GetObject のみ許可

6. コンテンツのアップロード
   └─ aws s3 sync html/ s3://tokita-s3-cloudfront-website-20260313/

7. DNS レコード設定
   └─ tokita202603.com → CloudFront ドメイン

8. 動作確認
   └─ https://tokita202603.com
```

---

## 8. セキュリティ考慮事項

- S3 バケットへの直接アクセスは不可 (OAC のみ許可)
- HTTP アクセスは CloudFront で HTTPS へリダイレクト
- TLS 1.2 以上のみ許可
- AWS マネージド証明書 (ACM) を使用し、証明書の自動更新が有効

---

## 9. コスト試算 (目安)

| サービス | 費用の目安 |
|----------|-----------|
| S3 ストレージ | 無視できるレベル (数 KB 程度) |
| S3 リクエスト | CloudFront キャッシュにより最小化 |
| CloudFront | 1TB/月まで無料枠あり (12 ヶ月) |
| ACM 証明書 | 無料 |
| Route 53 (使用する場合) | $0.50/ホストゾーン/月 + クエリ料金 |

---

## 10. 参考コマンド

```bash
# S3 バケット作成
aws s3api create-bucket \
  --bucket tokita-s3-cloudfront-website-20260313 \
  --region ap-northeast-1 \
  --create-bucket-configuration LocationConstraint=ap-northeast-1

# パブリックアクセスブロック設定
aws s3api put-public-access-block \
  --bucket tokita-s3-cloudfront-website-20260313 \
  --public-access-block-configuration \
    BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

# コンテンツのアップロード
aws s3 sync html/ s3://tokita-s3-cloudfront-website-20260313/ --delete

# CloudFront キャッシュ無効化
aws cloudfront create-invalidation \
  --distribution-id <DISTRIBUTION_ID> \
  --paths "/*"
```
