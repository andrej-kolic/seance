# Netlify deploys go through Netlify's API, not netlify-cli

- Status: accepted
- Date: 2026-12-06

## Context

The Netlify deploy ran `netlify deploy` from `netlify-cli`, a dev dependency of `@repo/infra-netlify`. At 27.23.0 it brought in 924 of the repo's 1,656 packages and every finding of `pnpm check:audit`: 19 high and 5 moderate, in `tar`, `glob` and `minimatch` under its function bundling and framework detection. The repo deploys static files only: no functions, no Netlify build.

## Decision

- `infra/netlify/tools/deploy-to-netlify.ts <dist-dir> [--prod]` deploys with Netlify's file digest API through Node's `fetch`; Node runs the TypeScript file directly. It sends the SHA-1 of every file, uploads only the files Netlify asks for, and waits until the deploy is `ready`. Without `--prod` the deploy is a draft.
- A request is retried up to 5 times, as `@netlify/api` 15 does: a 429 after the time in `X-RateLimit-Reset`, and a GET or PUT also after a dropped connection or a 5xx. A POST is not repeated on a 5xx, since it could create a second deploy.
- `_headers` and `_redirects` are uploaded as plain files, and Netlify applies them. Checked with a draft deploy on 2026-12-06: `/assets/x.js` got `cache-control: public,max-age=31536000,immutable`, `/about` returned `index.html` with 200, and `/_headers` returned 404.
- It writes `deploy_output.json` with the fields `netlify deploy --json` wrote, `url` for production only, so the `Deploy: Netlify` workflow reads it as before.
- `netlify-cli` is removed.

## Rejected

- `@netlify/api` 15.1.7, the client netlify-cli uses: it removed its folder deploy in 7.0.0, so the hashing, upload and waiting stay ours either way; it would replace only the request helper and its retries. It sends requests through `node-fetch` 3.3.2, last released in November 2023, instead of Node's `fetch`, and adds a 1 MB OpenAPI spec. Its types are wrong where a deploy needs them: netlify-cli works around them with `FIXME(@netlify/api)` casts for `required` and the upload body.
- Keeping `netlify-cli` and forcing patched versions with pnpm `overrides`: each fix is a major version (`tar` 7 → 8, `glob` 13 → 14, `minimatch` to 11) under code we don't test, and the 924 packages stay.
- Running netlify-cli only at deploy time with `pnpm dlx`: its 924 packages would be downloaded on every deploy without a lockfile and run with the auth token.
- A zip upload: Node has no zip writer, and Netlify's docs don't say whether a zip deploy can be a draft.

## Consequences

- A change to Netlify's deploy API breaks the script, with no CLI release to absorb it. The digest API it uses is the one Netlify's Go client, its 2020 API guide and netlify-cli 27.23.0 all use.
- Functions, edge functions and Netlify builds would need netlify-cli again.
- `netlify-cli` converts `_headers` and `_redirects` into a `netlify.toml` before uploading; this deploy relies on Netlify reading the files, as the draft deploy showed.
