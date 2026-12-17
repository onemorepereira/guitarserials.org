# AWS infrastructure

CDK stack (TypeScript) that provisions the production home for guitarserials.org:

```
┌─ Route 53 zone (pre-existing) ─────────────────────────────────────┐
│    guitarserials.org  A/AAAA  ─►  CloudFront distribution          │
│    www.guitarserials.org A/AAAA  ─►  same distribution             │
└────────────────────────────────────────────────────────────────────┘
           │
           ▼
┌─ CloudFront (us-east-1) ───────────────────────────────────────────┐
│  • ACM cert for apex + www                                         │
│  • Origin Access Control + private S3 origin                       │
│  • Security headers policy (HSTS, CSP, Referrer-Policy, …)         │
│  • CloudFront Function (viewer-request): 301 www → apex, 301       │
│    /brands/gibson → /brands/gibson/, then serves                   │
│    /brands/gibson/ as /brands/gibson/index.html                    │
│  • 403/404 → /404.html                                             │
└────────────────────────────────────────────────────────────────────┘
           │
           ▼
┌─ S3 bucket (private) ──────────────────────────────────────────────┐
│  guitarserials-web-prod-guitarserials-org                          │
│  Populated by .github/workflows/deploy.yml via `aws s3 sync`       │
└────────────────────────────────────────────────────────────────────┘
```

There is **no backend**. The stack hosts the output of `apps/web` (static HTML + CSS + JS + the Decoder React island), nothing else.

## One-time bootstrap

These steps assume you already registered `guitarserials.org` and created a Route 53 public hosted zone for it.

1. **Bootstrap the target account/region (once per account):**
   ```sh
   cd infra/aws
   pnpm install
   AWS_REGION=us-east-1 pnpm exec cdk bootstrap aws://<account-id>/us-east-1
   ```
2. **Find the hosted zone id** (starts with `Z…`):
   ```sh
   aws route53 list-hosted-zones-by-name --dns-name guitarserials.org. --query 'HostedZones[0].Id'
   ```
3. **Deploy:**
   ```sh
   AWS_REGION=us-east-1 \
   HOSTED_ZONE_ID=Z01234567ABCDEFGHIJKL \
     pnpm exec cdk deploy
   ```
   The stack name is `GuitarSerialsSite`. Outputs:
   - `BucketName` — target for the `aws s3 sync` in CI
   - `DistributionId` — target for CloudFront invalidation
   - `DeployRoleArn` — ARN the GitHub Actions workflow assumes via OIDC
4. **Set GitHub repo secrets** (Settings → Secrets and variables → Actions):
   - `AWS_DEPLOY_ROLE_ARN` — the `DeployRoleArn` output
   - `AWS_S3_BUCKET` — the `BucketName` output
   - `AWS_CLOUDFRONT_DISTRIBUTION_ID` — the `DistributionId` output
5. **Push to main.** The CI deploy workflow will sync the new build and invalidate CloudFront.

## Ongoing operations

- **Test:** `pnpm test` (from `infra/aws`, or `pnpm --filter ./infra/aws test` from the repo root). Runs `node --test 'test/*.test.mjs'`: the CloudFront Function (`lib/viewer-request.js`, loaded through `node:vm` and called with sample events) and the CSP directives (`lib/csp.mjs`). No dependencies beyond Node 22; the quoted glob is required, since a bare directory argument fails on Node 22.
- **Synth without AWS credentials:** `pnpm exec cdk synth -c hostedZoneId=ZTESTZONE0000 --quiet`. The hosted zone is built from attributes, so synth makes no lookups. CI's `infra` job runs the tests and this synth.
- **Preview infra changes:** `pnpm exec cdk diff`
- **Deploy infra changes:** `pnpm exec cdk deploy` (CDK is deployed by hand; `deploy.yml` only syncs the web build)
- **Tear down** (doesn't delete the S3 bucket because `RemovalPolicy.RETAIN`): `pnpm exec cdk destroy`

## Deploy order: CSP vs self-hosted fonts

The CSP lives here (`lib/csp.mjs`) and is deployed by hand; the web deploys itself on merge. Each half alone breaks fonts, so the switch to self-hosted fonts ships in three steps:

1. **CDK, transitional.** From the commit "fix(infra): absolute apex redirects and escaped query values; ships with the transitional CSP", which sits on top of the transitional-CSP commit and is tagged `infra-csp-transitional` so it stays reachable after a squash merge. Deploy it before the web PR merges:
   ```sh
   cd infra/aws
   AWS_REGION=us-east-1 HOSTED_ZONE_ID=Z01234567ABCDEFGHIJKL pnpm exec cdk deploy
   ```
   This allows `font-src 'self' https://fonts.gstatic.com` and `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`, and ships the www → apex redirect. Check it live: `curl -sI https://guitarserials.org/ | grep -i content-security-policy` and `curl -sI https://www.guitarserials.org/brands/gibson` (one 301 to `https://guitarserials.org/brands/gibson/`).
2. **Web.** Merge the PR. `deploy.yml` ships the self-hosted fonts; its CSP pre-flight refuses to sync if the live CSP's `font-src` doesn't allow `'self'` yet.
3. **CDK, final.** Once the web is live, deploy again from `main`, whose tip includes "feat(infra): final CSP without Google font hosts" (same command). The CSP then lists no Google hosts.

**Rollback.** Never `cdk deploy` a commit from before step 1: it restores the Google-only `font-src`, which breaks the self-hosted fonts and makes the deploy pre-flight block every web deploy. To undo only the redirect function, commit a revert of `lib/viewer-request.js` on top of the current CSP and deploy that. To roll the web back after step 3, first deploy the step-1 commit (`git checkout infra-csp-transitional`; Google fonts allowed again), then revert the web.

## Design notes

- **Why one region?** The ACM cert for CloudFront *must* live in `us-east-1`. Co-locating the rest keeps everything in one CloudFormation stack.
- **Why OAC instead of OAI?** OAC is the modern, AWS-recommended way to lock an S3 origin to a specific CloudFront distribution. It also signs requests with SigV4, which is required for bucket policies with KMS-managed encryption.
- **Why `RETAIN` on the bucket?** Accidental `cdk destroy` during experimentation shouldn't nuke production objects. Explicit delete required to clean up.
- **Why `PRICE_CLASS_100`?** Cheapest option (US/Canada/Europe edge locations). Can upgrade to `PRICE_CLASS_ALL` later without recreating the distribution.
- **Why a CloudFront Function for index rewriting?** S3 can't serve `index.html` from a nested folder when fronted by OAC (only the legacy website endpoint can, and that can't use OAC). The function 301s extensionless paths without a trailing slash to the slash form, then rewrites `<uri>/` to `<uri>/index.html`, which the bucket then serves. Functions are cheap and don't need a Lambda@Edge deployment.
- **Why redirect www in the same function?** Only one viewer-request function can be associated per cache behaviour. A `www.` host gets a single 301 to the hard-coded `https://guitarserials.org` (no part of the Host header reaches `Location`, so no open redirect), with the trailing slash already added and the query kept. Query values are passed through as they arrive, on the assumption that CloudFront hands them over still percent-encoded; AWS's event-structure page doesn't state it, so it is checked live after deploy with `curl -I 'https://www.guitarserials.org/brands/gibson/?s=A%20B'` (expect `location: https://guitarserials.org/brands/gibson/?s=A%20B`).
- **Why `csp.mjs` + `csp.d.mts`?** `node --test` imports the plain ESM array directly, and the `.d.mts` lets `site-stack.ts` typecheck under `noImplicitAny` without `allowJs`.
- **Why scope the OIDC sub to `refs/heads/main`?** We never want a PR preview or a feature branch workflow to be able to deploy prod. Pull requests trigger the CI workflow (lint/test/build) but not deploy.

## Costs

Rough steady-state for a personal-scale reference site (order of magnitude):
- S3 storage: <1 GB → pennies
- CloudFront: 10 GB/mo egress → ~$1
- Route 53 hosted zone: $0.50/mo
- ACM cert: free
- CloudFront Functions: first 2M invocations/mo free

So: under $2/month while traffic is modest, scaling linearly with CloudFront egress.
