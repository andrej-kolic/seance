# Sentry release names start with `seance@`

- Status: accepted, supersedes [T0011-source-maps-with-sentry-cli](../template/decisions/T0011-source-maps-with-sentry-cli.md)'s release name
- Date: 2026-11-30

## Context

Seance was made from `turborepo-react-starter`, and kept its Sentry release name `turborepo-react-starter@<APP_REACT_VERSION>+<short commit>` ([T0011-source-maps-with-sentry-cli](../template/decisions/T0011-source-maps-with-sentry-cli.md)). Sentry filters errors by release, so seance's errors would be filed as the starter's. The root package is now named `seance`.

## Decision

- `Sentry.init` sets the release `seance@<APP_REACT_VERSION>+<short commit>`, or `seance@<APP_REACT_VERSION>` outside a git checkout. The name is the `RELEASE_PACKAGE` constant in `packages/web/src/error-reporting/release.ts`.
- The rest of [T0011-source-maps-with-sentry-cli](../template/decisions/T0011-source-maps-with-sentry-cli.md)'s release format stands: the commit, the `.` before it when the version already has a `+`, and no release on the source map upload.

## Rejected

- Reading the name from the root `package.json` at build time: it would follow a later rename on its own, but needs a new build variable passed through all three bundlers for one word.

## Consequences

- Errors reported before this change are under `turborepo-react-starter@…` releases; a Sentry search by release has to name both.
