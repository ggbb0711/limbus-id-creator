# Frontend deployment

The site is moving from Netlify to AWS. `id-creator/sst.config.ts` creates everything with SST: CloudFront, S3, Lambda (through OpenNext), the ISR cache, and in production a $10 monthly budget alert. All commands run from the repo root.

## Status on 2026-12-18

- Done: first test deploy, the backend supports `FrontendPreviewUri`, the domain is in our own Name.com account.
- The first test address, `d277q2oxmncuae.cloudfront.net`, no longer resolves, but the backend still allows it. Clear `FrontendPreviewUri` or replace it with the next test address.
- Done: the nameservers were changed from Netlify to Route 53 on 2026-12-18 at 13:28 UTC (section 5, steps 1 to 6). Netlify still serves the site.
- Next: renew the domain (section 4). Wait until 2026-12-20 13:30 UTC, then do the production deploy (section 6). Leave the Netlify DNS zone alone until the cleanup.

| Date | What |
| --- | --- |
| 2027-01-22 | Last day to have renewed the domain at Name.com, leaving 15 days of margin |
| 2027-02-06 | The domain registration expires (06:33 UTC) |
| 2027-03-03 | Netlify's current HTTPS certificate expires. Finish section 6 before this |

Until the cleanup section is done, keep `id-creator/netlify.toml`, `@netlify/plugin-nextjs` and the Netlify tests. Netlify still deploys from `main` and is the rollback.

## 1. AWS account

1. Turn on MFA for the root user and do not create access keys for it.
2. As root, open Account and activate "IAM user and role access to Billing information". Without it the deploy user cannot create or see the budget.
3. In IAM, create a user such as `limbus-deploy` without console access and attach `AdministratorAccess`. SST creates IAM roles, so a narrow policy is easy to get wrong; see https://sst.dev/docs/iam-credentials.
4. Under the user's Security credentials, create an access key for the command line. Never commit it, and delete it once GitHub deploys work (section 7).
5. Sign in on your machine (`aws configure sso` or `aws configure`) and check it with `aws sts get-caller-identity`.

## 2. Environment files

Copy the production values from Netlify into `id-creator/.env.production`, and the same values into `id-creator/.env.preview` for the test stage. Both are gitignored.

- Required: `API_URL`, `NEXT_PUBLIC_SERVER_URL`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, `NEXT_PUBLIC_ASSET_URL`. The deploy stops if one is missing or points at localhost.
- `NEXT_PUBLIC_SERVER_URL` must be the full address of the API. Nothing on AWS proxies `/API`.
- `AWS_REGION` is optional and defaults to `us-east-1`. Pick the region closest to the backend before the first deploy; do not change it later.
- Leave `SITE_DOMAIN` out for now.
- Never put `AWS_PROFILE` or any other AWS credential setting in `.env` or `.env.production`. OpenNext copies both files into the Lambda, where `AWS_PROFILE` stops it from using its own role: the page cache fails and blog articles return 404. Set the profile in the terminal instead: `export AWS_PROFILE=<profile>`.
- Start from Netlify's values, not from a copy of the local `.env`. For example, the live `SITEMAP_POST_COUNT` is higher than the local one.

The API must be reachable during a deploy, because the home, forum and sitemap pages are built from it.

Keep deploy values out of `id-creator/.env`. That file is for local development, and a deployed `NEXT_PUBLIC_ASSET_URL` in it makes 7 frontend tests fail.

## 3. Test deploy

1. `npm run frontend:deploy:preview`, then open the printed `cloudfront.net` address.
2. Check the home page, forum, a post, the blog, the card creator, `/Images/...` redirects and that `/wp-login.php` returns 404.
3. To test login and uploads, set the backend's `FrontendPreviewUri` to the `cloudfront.net` address, with no trailing slash, and restart it. It takes one address. Leave `FrontendUri` as the live site. Also add the address to the Google OAuth client's authorized JavaScript origins and the CORS rules of the upload bucket. Browsers that block third-party cookies may still drop the session on this address.
4. Publish and edit a post, then check that the forum and post page update.

Remove the test stage when done: `npm run frontend:deploy:preview:teardown`. Also clear `FrontendPreviewUri` and remove the origins added in step 3. A new test stage gets a new address.

## 4. Domain at Name.com

Name.com is the registrar: it holds the registration and bills the renewal. Route 53 will be the DNS host: it answers where the domain points. These are separate, so DNS can move to Route 53 now while the registration stays at Name.com.

1. Renew the domain for at least a year now. The new year is added to the current expiry date, so renewing early loses nothing.
2. Turn on auto-renew, and check that the payment method and contact email are current.
3. Confirm the new date: `curl -s https://rdap.verisign.com/com/v1/domain/<domain>` should show an expiration in 2028 or later.
4. Keep the transfer lock on. It does not block nameserver changes.
5. Do not switch to Name.com's default nameservers and do not add DNS records at Name.com. The only DNS change there is the one in section 5.

Moving the registration to Route 53 as well is optional and changes nothing for visitors. Do not rely on it as the renewal: the account move may have started a 60-day transfer lock, which would last until about 2027-02-16, after the expiry date. If you still want it later, finish the site move first, then unlock the domain at Name.com, get the transfer code, and start the transfer in Route 53 with the Route 53 nameservers kept. For a .com it costs one year's fee and adds one year.

## 5. Move DNS to Route 53 while Netlify still serves the site

1. In Route 53, create a public hosted zone for the domain in the same AWS account as the deploy. It costs $0.50 a month. Note its four `awsdns` nameservers.
2. Add these records. This is the full list from the Netlify DNS export on 2026-12-18, with its two `NETLIFY` records replaced by A records. "root" means the domain itself: leave the record name empty in Route 53.

| Name | Type | Value | TTL |
| --- | --- | --- | --- |
| root | A | `75.2.60.5` (Netlify's address for external DNS) | 300 |
| `www` | A | `75.2.60.5` | 300 |
| `assets` | CNAME | `d3su0r32jdatba.cloudfront.net` | 300 |
| `_7c1258bb959493884bb2c28f638f7737.assets` | CNAME | `_768adaba21432ebc12134ab30cfac903.wzccmgtwzk.acm-validations.aws` | 300 |
| `api` | CNAME | `3878c51d-4ca6-4f12-8cc9-c17effba3cf3.cname.koyeb.app` | 300 |
| root | TXT | `"google-site-verification=KR78jLiVYar8-jXJ5cRD5L0hUl3iSpDIu_elOTCNHEo"` | 300 |

3. Keep the `_7c1258...` record permanently. AWS uses it to renew the HTTPS certificate for `assets`; without it, images stop loading when the certificate expires on 2027-07-01.
4. Keep `www` as an A record, not a CNAME. The AWS deploy replaces A records but fails on a CNAME.
5. Check each record against the new zone: `dig @<route53-nameserver> <name> <type>`.
6. In Name.com, open My Domains, the domain, then Manage Nameservers. Remove the four `nsone.net` entries, add the four from step 1 and save. There must be no mix of old and new.
7. Wait until `dig NS <domain>` shows only the Route 53 nameservers, then 48 hours more. Do not delete or edit the Netlify DNS zone during this time, because some visitors still use it.
8. Check the site, `www`, `assets`, login and the API.

No MX, CAA or AAAA records existed on the root, and DNSSEC is off, so nothing extra is needed for those.

Rollback: put the four `nsone.net` nameservers back at Name.com.

After this step Netlify may be unable to renew its certificate, because its DNS zone is no longer in use. Continue with section 6 soon.

## 6. Production deploy and switch

1. Set the alert address: `cd id-creator && npx sst secret set BudgetAlertEmail <email> --stage production`.
2. `npm run frontend:deploy` without `SITE_DOMAIN`, and check the `cloudfront.net` address.
3. Add `SITE_DOMAIN=<domain>` to `.env.production` and run `npm run frontend:deploy` again. This creates the certificate, moves the root and `www` to CloudFront, and blocks the `cloudfront.net` address.
4. Check login, uploads, posting, images and `www`.
5. Check that the budget exists in AWS Budgets and the Lambda log groups keep logs for 14 days.

Rollback: in Route 53, change the root and `www` A records back to plain A records with `75.2.60.5`, and delete their AAAA records. The deploy adds AAAA records, and leaving them would keep IPv6 visitors on AWS.

## 7. Automatic deploys from GitHub

After this section, every push to `main` that changes `id-creator/` deploys production by itself. GitHub signs in to AWS with a short-lived token (OIDC), so no AWS key is stored in GitHub. Do this after section 6 works from your machine.

`.github/workflows/deploy.yml` installs, lints, typechecks, tests, writes `SITE_ENV` to `.env.production`, signs in to AWS and runs `npm run deploy`. If any step fails, nothing is deployed. It does nothing until `AWS_DEPLOY_ENABLED` is `true`.

### 7.1 Let AWS trust GitHub

1. In the AWS console, open IAM, Identity providers, Add provider.
2. Choose OpenID Connect. Provider URL: `https://token.actions.githubusercontent.com`. Audience: `sts.amazonaws.com`. An AWS account can have only one provider for this URL, so reuse it if it exists.

### 7.2 Create the deploy role

1. Open IAM, Roles, Create role, Custom trust policy, and paste this with your AWS account ID:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::<account-id>:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
          "token.actions.githubusercontent.com:sub": "repo:ggbb0711/limbus-id-creator:environment:production",
          "token.actions.githubusercontent.com:ref": "refs/heads/main"
        }
      }
    }
  ]
}
```

2. Attach `AdministratorAccess`. SST recommends it to start with; see https://sst.dev/docs/iam-credentials for a narrower policy.
3. Name it `limbus-id-creator-github-deploy`, create it, and copy its ARN.

The `sub` line allows only jobs in this repository that use the `production` environment, and the `ref` line allows only the `main` branch. Because the job uses an environment, `sub` does not contain the branch, so `ref` is needed for that. Do not replace any part of it with `*`, because other repositories could then use the role.

### 7.3 Create the GitHub environment

1. In the repository, open Settings, Environments, New environment, and name it exactly `production`.
2. Under Deployment branches and tags, choose Selected branches and tags, and add `main`. This stops other branches from deploying.
3. Optional: add yourself under Required reviewers to approve each deploy by hand.

### 7.4 Add the variables

Open Settings, Secrets and variables, Actions, the Variables tab, New repository variable. Use repository variables, not environment variables: the workflow reads `AWS_DEPLOY_ENABLED` before it enters the environment.

| Name | Value |
| --- | --- |
| `AWS_DEPLOY_ROLE_ARN` | The ARN from 7.2 |
| `AWS_REGION` | Only if it is not `us-east-1` |
| `SITE_ENV` | The full content of `.env.production` |
| `AWS_DEPLOY_ENABLED` | `true`, added last, in 7.5 |

Check `SITE_ENV` before saving:

- It must contain `SITE_DOMAIN=<domain>`. Without it, the deploy detaches the domain from the site.
- It must not contain `AWS_PROFILE` (see section 2).
- It must not contain secrets, because variables can appear in the workflow logs.

`BudgetAlertEmail` does not need to be added. SST already stores it in AWS.

### 7.5 Turn it on

1. Merge the AWS branch into `main`. Netlify also deploys from `main` until the cleanup, which is expected.
2. Add `AWS_DEPLOY_ENABLED` with the value `true`.
3. Open Actions, Deploy frontend, Run workflow, and choose `main`.
4. When it passes, check the home page, a blog article and login on the live site.
5. Delete the access key of the deploy user in IAM if you no longer deploy from your machine.

From now on:

- When a value in `.env.production` changes, update `SITE_ENV` too, then run the workflow. Changing a variable does not start a deploy.
- Do not deploy from your machine while the workflow is running. SST locks the stage and one of them fails.
- To pause automatic deploys, set `AWS_DEPLOY_ENABLED` to `false`.
- To undo a bad deploy, revert the commit on `main`.

### 7.6 If it fails

| Message | Likely cause |
| --- | --- |
| The job is skipped | `AWS_DEPLOY_ENABLED` is not exactly `true`, it is not a repository variable, or the branch is not `main` |
| `Not authorized to perform sts:AssumeRoleWithWebIdentity` | The `sub`, `ref` or `aud` in the trust policy does not match, or the environment has another name |
| `No OpenIDConnect provider found` | 7.1 is missing or the URL has a typo |
| `Missing environment variables for the deploy` | `SITE_ENV` is empty or incomplete |
| A message about a lock | A deploy was interrupted. Make sure none is running, then run `npx sst unlock --stage production` in `id-creator` |

## 8. Cleanup after a week

1. Delete the Netlify DNS zone and the Netlify site. The domain no longer depends on Netlify: it renews at Name.com. Keep the Route 53 hosted zone.
2. Delete `netlify.toml`, `@netlify/plugin-nextjs`, `src/config/netlifyHeaders.test.ts`, `src/config/netlifyRedirects.test.ts`, the Netlify line in the privacy policy, and this section.
3. Delte this file

## Costs to watch

- Every published, edited or deleted post clears several pages from CloudFront. The first 1,000 cleared paths a month are free, then $0.005 each.
- The budget covers the whole AWS account, not only this site. It sends email and does not stop spending.
- Cold starts appear as `initDurationMs` in the server Lambda's logs. If they are a problem, set `warm: 1` on the site in `sst.config.ts`.
