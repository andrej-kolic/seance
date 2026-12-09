# Every check build loads its placeholder values from .env.profile

- Status: accepted, supersedes the placeholder address of [T0032-ci-checks-the-build-without-the-mock](T0032-ci-checks-the-build-without-the-mock.md) and the file name `.env.features` of [T0013-build-profiles](T0013-build-profiles.md)
- Date: 2026-12-09

## Context

[T0032-ci-checks-the-build-without-the-mock](T0032-ci-checks-the-build-without-the-mock.md) put the placeholder API address in three places: `packages/e2e/lib/api-url.ts`, `verify-build.yml` and the root `package.json` check scripts. A repo that adds an address variable, such as an auth server's, had to add it in each, and a check build that missed it called the real address from the stage's file (#298).

## Decision

- [`packages/web/.env.profile`](../../../packages/web/.env.profile) holds the placeholder values of every check build, such as `APP_REACT_API_URL="https://api.example.test"`; a `.test` host never resolves. The loader reads it on every profile, after `.env.dev-server` and before the profile's own file.
- The profile's own file is `.env.profile.<profile>`: `.env.features` is now `.env.profile.features`. The name says which variable loads it, as `BUILD_ENVIRONMENT=staging` loads `.env.staging`.
- E2E learns the build's address from `readEnvFiles` in [`environment.ts`](../../../packages/dev-tools/config/environment.ts), which reads the loader's file list and writes nothing into `process.env`.
- A unit test fails when `.env`, a stage's file or `.env.dev-server` sets a key to an `http(s)` address that `.env.profile` doesn't set.
- The rest as in T0032.

## Rejected

- E2E calls `loadEnvironmentVariables`: it writes the files' `APP_REACT_*` values into `process.env`, Playwright's preview build inherits them, and Turbo hashes `APP_REACT_*`, so E2E would rebuild instead of reusing the build the checks ran on.
- E2E parses only `.env.profile`: a second copy of the file order.
- `.env.check` next to `.env.features`: neither name says which variable loads it, and a stage named `check` would clash.
- `.env.test`, as Next.js and dotenv-flow name it: a stage named `test` would clash.
- `.env.bare` next to `.env.features`: the placeholders in two files, or `features` also loading `bare`'s file.

## Consequences

- An address variable goes in one file, and `pnpm test` fails until it does.
- Every run on a profile gets the placeholder, not the mock: `BUILD_PROFILE=bare pnpm build:app`, the dev server in `verify-dev.yml`, and `Verify: Perf`, which now measures the page without MSW starting before the first render, as production ships.
- `@repo/e2e` depends on `@repo/web`, for the folder of its env files.
- A repo made from the template renames its own `.env.features` when it syncs.
