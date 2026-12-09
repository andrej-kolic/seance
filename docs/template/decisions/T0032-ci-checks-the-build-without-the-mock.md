# CI checks the build without the mock; the mock gets its own workflow

- Status: accepted, supersedes the CI line of [T0021-e2e-mocks-the-api](T0021-e2e-mocks-the-api.md); placeholder address superseded by [T0040-check-builds-load-env-profile](T0040-check-builds-load-env-profile.md)
- Date: 2026-12-05

## Context

`Verify: Build` checked size, env guards and page split on the build the env files give, which has the mock inside the app (`APP_REACT_API_URL="mock"`), then built twice more for the two E2E runs ([T0021-e2e-mocks-the-api](T0021-e2e-mocks-the-api.md)). The size check left MSW out by file name (`msw-browser-*.js`). A project whose mock loads its handlers through `import()` gets more MSW files under other names, and the size check then fails on code production never ships (#270).

## Decision

- `verify-build.yml` sets `APP_REACT_API_URL` to the E2E placeholder address (`https://api.example.test`) for the whole job, as production ships with an API address. It builds once, checks size, env guards and page split, and the full E2E suite reuses that build from Turbo's cache.
- `pnpm check:size`, `pnpm check:env-guards` and `pnpm check:page-split` build with the same address unless the shell sets `APP_REACT_API_URL`.
- [`size-limit.ts`](../../../packages/dev-tools/config/size-limit.ts) has no MSW entry. Only `mockServiceWorker.js` stays out of "Everything downloaded": every build copies it from `packages/web/public/`, but only a page with the mock downloads it.
- [`verify-mock.yml`](../../../.github/workflows/verify-mock.yml) builds with `APP_REACT_API_URL=mock`, checks env guards (MSW's code loads only through `import()`) and page split, and runs the `@in-app-mock` test. It runs on PRs that change mock files or `pnpm-lock.yaml`, on every bundler with `bare`, and on all 6 bundler and profile pairs when run by hand. It is not a required check.

## Rejected

- Keep checking the mock build and leave out more MSW file names: each project's mock splits into different files, so the list never stays right.
- Keep the `@in-app-mock` run in `verify-build.yml`: every PR would build each app twice, once for code production never ships.

## Consequences

- The size limits measure only what production ships. Nothing measures the mock's size.
- A change that breaks the mock from a file outside `verify-mock.yml`'s paths, such as a bundler config, shows up only in a run by hand or on the next PR that touches the mock. A deploy that ships the mock still checks its env guards.
- Each `Build + E2E` job builds its app once, not three times.
- The placeholder address is in three places: `packages/e2e/lib/api-url.ts`, `verify-build.yml` and the root `package.json` check scripts.
