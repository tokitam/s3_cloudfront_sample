# TODO

## 設計

- [x] 詳細設計書の作成 (`docs/`)

## AWS 事前準備

- [x] AWS CLI の設定確認 (`aws configure`)
- [x] ACM 証明書のリクエスト (us-east-1 リージョン、`tokita202603.com` および `www.tokita202603.com`)
  - ARN: `arn:aws:acm:us-east-1:749929395433:certificate/a6f34d6d-92d6-4190-8774-f080152daa4b`
- [x] ACM 証明書の DNS 検証完了 (STATUS: SUCCESS)

## S3

- [x] S3 バケットの作成 (`tokita-s3-cloudfront-website-20260313`)
  - [x] パブリックアクセスのブロック設定 (すべてブロック)
  - [ ] バケットバージョニングの設定 (任意)
- [x] コンテンツを S3 へアップロード (`html/` 以下)

## CloudFront

- [x] CloudFront OAC (Origin Access Control) の作成
  - OAC ID: `E1QT6700CB4O06`
- [x] S3 バケットポリシーの設定 (CloudFront OAC からのアクセスのみ許可)
- [x] CloudFront ディストリビューションの作成
  - Distribution ID: `E37FFLIXL87826`
  - CloudFront ドメイン: `d2f1hvtygqqkz9.cloudfront.net`
  - [x] オリジン: S3 バケット (OAC 経由)
  - [x] デフォルトルートオブジェクト: `index.html`
  - [x] HTTPS のみ (HTTP → HTTPS リダイレクト)
  - [x] カスタムドメイン: `tokita202603.com`
  - [x] ACM 証明書の関連付け
  - [x] エラーページ設定 (403/404 → `/index.html`)

## DNS 設定

- [x] DNS レコードの設定 (`tokita202603.com` → CloudFront ディストリビューションドメイン)
  - [x] A レコード (Alias) を Route 53 に追加 (Change ID: C039143426J3QR62YKD2S)

## 動作確認

- [ ] `https://tokita202603.com` でアクセス確認 (CloudFront デプロイ完了後)
- [ ] HTTP → HTTPS リダイレクト確認
- [ ] コンテンツ表示確認

## 運用

- [ ] デプロイスクリプトの整備 (任意)
- [ ] CloudFront キャッシュ無効化手順の確認
