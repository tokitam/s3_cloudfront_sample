import * as cdk from 'aws-cdk-lib/core';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as route53 from 'aws-cdk-lib/aws-route53';
import { Construct } from 'constructs';

const ACCOUNT_ID = '749929395433';
const DISTRIBUTION_ID = 'E37FFLIXL87826';
const CLOUDFRONT_DOMAIN = 'd2f1hvtygqqkz9.cloudfront.net';
const BUCKET_NAME = 'tokita-s3-cloudfront-website-20260313';
const DOMAIN_NAME = 'tokita202603.com';
const HOSTED_ZONE_ID = 'Z087417112KQDIURXB42S';
const ACM_CERT_ARN = 'arn:aws:acm:us-east-1:749929395433:certificate/a6f34d6d-92d6-4190-8774-f080152daa4b';
// CloudFront の Route 53 ホストゾーン ID (固定値)
const CF_HOSTED_ZONE_ID = 'Z2FDTNDATAQYW2';

export class CdkStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // S3 バケット
    const bucket = new s3.CfnBucket(this, 'WebsiteBucket', {
      bucketName: BUCKET_NAME,
      publicAccessBlockConfiguration: {
        blockPublicAcls: true,
        ignorePublicAcls: true,
        blockPublicPolicy: true,
        restrictPublicBuckets: true,
      },
    });
    bucket.applyRemovalPolicy(cdk.RemovalPolicy.DESTROY);

    // S3 バケットポリシー (CloudFront OAC からのみアクセス許可)
    const bucketPolicy = new s3.CfnBucketPolicy(this, 'WebsiteBucketPolicy', {
      bucket: BUCKET_NAME,
      policyDocument: {
        Version: '2012-10-17',
        Statement: [
          {
            Sid: 'AllowCloudFrontServicePrincipal',
            Effect: 'Allow',
            Principal: { Service: 'cloudfront.amazonaws.com' },
            Action: 's3:GetObject',
            Resource: `arn:aws:s3:::${BUCKET_NAME}/*`,
            Condition: {
              StringEquals: {
                'AWS:SourceArn': `arn:aws:cloudfront::${ACCOUNT_ID}:distribution/${DISTRIBUTION_ID}`,
              },
            },
          },
        ],
      },
    });
    bucketPolicy.applyRemovalPolicy(cdk.RemovalPolicy.DESTROY);

    // CloudFront OAC (Origin Access Control)
    const oac = new cloudfront.CfnOriginAccessControl(this, 'OAC', {
      originAccessControlConfig: {
        name: 'tokita-s3-cloudfront-oac',
        description: `OAC for ${BUCKET_NAME}`,
        originAccessControlOriginType: 's3',
        signingBehavior: 'always',
        signingProtocol: 'sigv4',
      },
    });
    oac.applyRemovalPolicy(cdk.RemovalPolicy.DESTROY);

    // CloudFront ディストリビューション
    const distribution = new cloudfront.CfnDistribution(this, 'Distribution', {
      distributionConfig: {
        aliases: [DOMAIN_NAME],
        defaultRootObject: 'index.html',
        enabled: true,
        comment: `${DOMAIN_NAME} static website`,
        httpVersion: 'http2and3',
        ipv6Enabled: true,
        priceClass: 'PriceClass_All',
        origins: [
          {
            id: `S3-${BUCKET_NAME}`,
            domainName: `${BUCKET_NAME}.s3.ap-northeast-1.amazonaws.com`,
            s3OriginConfig: { originAccessIdentity: '' },
            originAccessControlId: oac.ref,
          },
        ],
        defaultCacheBehavior: {
          targetOriginId: `S3-${BUCKET_NAME}`,
          viewerProtocolPolicy: 'redirect-to-https',
          allowedMethods: ['GET', 'HEAD'],
          cachedMethods: ['GET', 'HEAD'],
          cachePolicyId: '658327ea-f89d-4fab-a63d-7e88639e58f6',
          compress: true,
        },
        customErrorResponses: [
          { errorCode: 403, responsePagePath: '/index.html', responseCode: 200, errorCachingMinTtl: 300 },
          { errorCode: 404, responsePagePath: '/index.html', responseCode: 200, errorCachingMinTtl: 300 },
        ],
        viewerCertificate: {
          acmCertificateArn: ACM_CERT_ARN,
          sslSupportMethod: 'sni-only',
          minimumProtocolVersion: 'TLSv1.2_2021',
        },
        restrictions: {
          geoRestriction: { restrictionType: 'none' },
        },
      },
    });
    distribution.applyRemovalPolicy(cdk.RemovalPolicy.DESTROY);

    // Route 53 A レコード (Alias → CloudFront)
    // NOTE: AWS::Route53::RecordSet は cdk import 非対応のため deploy で追加
    const aRecord = new route53.CfnRecordSet(this, 'ARecord', {
      hostedZoneId: HOSTED_ZONE_ID,
      name: `${DOMAIN_NAME}.`,
      type: 'A',
      aliasTarget: {
        dnsName: CLOUDFRONT_DOMAIN,
        hostedZoneId: CF_HOSTED_ZONE_ID,
        evaluateTargetHealth: false,
      },
    });
    aRecord.applyRemovalPolicy(cdk.RemovalPolicy.DESTROY);
  }
}
