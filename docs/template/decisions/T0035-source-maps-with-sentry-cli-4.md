# Source maps upload with Sentry CLI 4

- Status: accepted, supersedes the CLI calls of [T0011-source-maps-with-sentry-cli](T0011-source-maps-with-sentry-cli.md)
- Date: 2026-12-06

## Context

Sentry CLI 4 is a new CLI in the `sentry` package ([migration guide](https://cli.sentry.dev/migrating-from-v3/)): `sourcemaps upload --strict` is gone, `sentry auth login` refuses an organization auth token, `info --config-status-json` doesn't report the org and project a `.sentryclirc` sets, though the upload reads them, and without an org and project the upload guesses them from a DSN in the repo or the folder name instead of failing.

## Decision

- The script runs `sentry sourcemap inject`, then `sentry sourcemap upload --wait=120`: `--wait` fails the upload when Sentry can't process a map, the job `--strict` did. Both run without stdin and with `SENTRY_FORCE_ENV_TOKEN=1`, so an auth error can't start an interactive login, and the org's token wins over a developer's stored `sentry auth login`.
- It checks only for an auth token before uploading; without an org and project, the CLI's guess decides where the upload goes, and a guess outside the token's org fails it.
- It sets `SENTRY_CLI_NO_TELEMETRY=1`.
- `sentry` is pinned to the newest version older than pnpm's one-day minimum release age, with no `minimumReleaseAgeExclude`.

Everything else stays as in T0011.

## Consequences

- A deploy from a developer's machine waits for Sentry to process the maps, up to two minutes.
