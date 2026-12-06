# Netlify deploy

Deploys the app's build to an existing Netlify site through Netlify's API. How to run a deploy: [docs/template/deploy.md](../../docs/template/deploy.md).

## Set up once

The deploy needs two values: the site's ID and a personal access token.

1. Create the token: [Netlify's docs](https://docs.netlify.com/api-and-cli-guides/api-guides/get-started-with-api/#authentication).
2. Find the site ID: it follows the site's name in this command's output (`seance	b4857302-…`). The command needs [`jq`](https://jqlang.org/download/).

   ```sh
   curl -s -H "Authorization: Bearer <token>" "https://api.netlify.com/api/v1/sites?name=<site-name>" | jq -r '.[] | "\(.name)\t\(.id)"'
   ```

3. For deploys from your machine: copy [`.env.example`](.env.example) to `.env` in this folder and set `NETLIFY_SITE_ID` and `NETLIFY_AUTH_TOKEN`. Git ignores `.env`.
4. For deploys from GitHub: add both as repository secrets.

   ```sh
   gh secret set NETLIFY_SITE_ID
   gh secret set NETLIFY_AUTH_TOKEN
   ```

## What a deploy does

[`tools/deploy-netlify.sh`](tools/deploy-netlify.sh) copies [`_headers`](_headers) and [`_redirects`](_redirects) into the app's `dist/`, then runs `dev-tools-sentry-sourcemaps`: it uploads the source maps to your Sentry project and deletes them from `dist/` ([error-reporting.md](../../docs/template/error-reporting.md#readable-stack-traces)). Then [`tools/deploy-to-netlify.ts`](tools/deploy-to-netlify.ts) uploads the files Netlify doesn't already have; Netlify applies `_headers` and `_redirects` itself ([T0036-deploy-netlify-through-api](../../docs/template/decisions/T0036-deploy-netlify-through-api.md)). Only `BUILD_ENVIRONMENT=production` updates the live site; any other stage makes a draft deploy at its own address. The result is written to `deploy_output.json` with the fields `netlify deploy --json` wrote (`deploy_url`, `logs`, …; the site's address `url` for production only), which git ignores.
