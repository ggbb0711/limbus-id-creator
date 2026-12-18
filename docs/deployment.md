# Frontend deployment

The site is moving from Netlify to AWS. `id-creator/sst.config.ts` creates everything with SST: CloudFront, S3, Lambda (through OpenNext), the ISR cache, and in production a $10 monthly budget alert. All commands run from the repo root.

Until the cleanup section is done, keep `id-creator/netlify.toml`, `@netlify/plugin-nextjs` and the Netlify tests. Netlify still deploys from `main` and is the rollback.

## 1. AWS account

1. Turn on MFA for the root user and create a separate admin identity for deploys.
2. Sign in on your machine (`aws configure sso` or `aws configure`) and check it with `aws sts get-caller-identity`.

## 2. Environment files

Copy the production values from Netlify into `id-creator/.env.production`, and the same values into `id-creator/.env.preview` for the test stage. Both are gitignored.

- Required: `API_URL`, `NEXT_PUBLIC_SERVER_URL`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, `NEXT_PUBLIC_ASSET_URL`. The deploy stops if one is missing or points at localhost.
- `NEXT_PUBLIC_SERVER_URL` must be the full address of the API. Nothing on AWS proxies `/API`.
- `AWS_REGION` is optional and defaults to `us-east-1`. Pick the region closest to the backend before the first deploy; do not change it later.
- Leave `SITE_DOMAIN` out for now.

The API must be reachable during a deploy, because the home, forum and sitemap pages are built from it.

## 3. Test deploy

1. `npm run frontend:deploy:preview`, then open the printed `cloudfront.net` address.
2. Check the home page, forum, a post, the blog, the card creator, `/Images/...` redirects and that `/wp-login.php` returns 404.
3. To test login and uploads, add the `cloudfront.net` address (no trailing slash) to the backend's `FrontendUri`, separated by a comma: `FrontendUri=https://<domain>,https://<id>.cloudfront.net`. Deploy the backend version that splits on commas before setting two addresses, because older versions would block the live site. Also add the address to the Google OAuth client's authorized JavaScript origins and the CORS rules of the upload bucket. Browsers that block third-party cookies may still drop the session on this address.
4. Publish and edit a post, then check that the forum and post page update.

Remove the test stage when done: `cd id-creator && npx sst remove --stage preview`. Also remove the origins added in step 3.

## 4. Move DNS while Netlify still serves the site

1. Ask Netlify support whether they will change the nameservers of the domain to Route 53, and whether DNSSEC is off.
2. Create a public hosted zone for the domain in Route 53, in the same AWS account.
3. Copy every record from Netlify DNS except NS and SOA: `assets`, the API, TXT, MX, CAA. If there are CAA records, allow `amazon.com`.
4. Point the root at Netlify with the A record address Netlify gives for external DNS. Add `www` as an A record with the same address, not a CNAME, because the AWS deploy replaces A records but fails on a CNAME. Check `www` first: `curl -sI --resolve www.<domain>:443:<address> https://www.<domain>`.
5. Set the TTL of both to 300.
6. Compare each record with `dig @<route53-nameserver> <name> <type>`.
7. Send Netlify support the four Route 53 nameservers. Wait until `dig NS <domain>` shows them, then 48 hours more.

## 5. Production deploy and switch

1. Set the alert address: `cd id-creator && npx sst secret set BudgetAlertEmail <email> --stage production`.
2. `npm run frontend:deploy` without `SITE_DOMAIN`, and check the `cloudfront.net` address.
3. Add `SITE_DOMAIN=<domain>` to `.env.production` and run `npm run frontend:deploy` again. This creates the certificate, moves the root and `www` to CloudFront, and blocks the `cloudfront.net` address.
4. Check login, uploads, posting, images and `www`.
5. Check that the budget exists in AWS Budgets and the Lambda log groups keep logs for 14 days.

Rollback: in Route 53, point the root and `www` A records back at the Netlify address.

## 6. Automatic deploys from GitHub

`.github/workflows/deploy.yml` does nothing until `AWS_DEPLOY_ENABLED` is `true`.

1. In IAM, add the identity provider `https://token.actions.githubusercontent.com` with audience `sts.amazonaws.com`.
2. Create a role for it, limited to the subject `repo:ggbb0711/limbus-id-creator:environment:production`. SST recommends `AdministratorAccess` to start with; see https://sst.dev/docs/iam-credentials for a narrower policy.
3. In GitHub, create the environment `production` and allow only the `main` branch.
4. Add repository variables: `AWS_DEPLOY_ROLE_ARN`, `AWS_REGION` if it is not `us-east-1`, `SITE_ENV` with the full content of `.env.production` including `SITE_DOMAIN`, and `AWS_DEPLOY_ENABLED` set to `true`. Variables are not secret, so put no secrets in `SITE_ENV`.

## 7. Cleanup after a week

1. Delete the Netlify site, but keep the Netlify account: the domain renews there.
2. Delete `netlify.toml`, `@netlify/plugin-nextjs`, `src/config/netlifyHeaders.test.ts`, `src/config/netlifyRedirects.test.ts`, the Netlify line in the privacy policy, and this section.

## Costs to watch

- Every published, edited or deleted post clears several pages from CloudFront. The first 1,000 cleared paths a month are free, then $0.005 each.
- The budget covers the whole AWS account, not only this site. It sends email and does not stop spending.
- Cold starts appear as `initDurationMs` in the server Lambda's logs. If they are a problem, set `warm: 1` on the site in `sst.config.ts`.
