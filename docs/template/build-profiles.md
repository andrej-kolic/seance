# Build profiles

Build profiles exist only for checks: `pnpm e2e`, `pnpm check:size`, `pnpm check:env-guards` and `pnpm check:page-split`, which run on both profiles, and the `Verify: Perf` workflow, which runs on `bare` only. A profile makes a check build the app the same way on every machine and never read a developer's secrets. Before profiles, a check built whatever was in your `.env.local`: E2E sent events to your real Sentry project, and CI, which had no DSN, never tested Sentry at all. [T0013-build-profiles](decisions/T0013-build-profiles.md).

`BUILD_PROFILE` names one of two builds: `bare`, with no optional features, as a fork ships it, and `features`, with every optional feature on with fake values. Running a check on both checks every feature off and on.

Every build on a profile, `BUILD_PROFILE=bare pnpm build:app` included, loads [`packages/web/.env.profile`](../../packages/web/.env.profile) after the stage's file. It sets a placeholder API address (`https://api.example.test`), so a check builds without the mocked API, as production ships, unless the shell sets `APP_REACT_API_URL`. `APP_REACT_API_URL=mock` puts the mock in, as in `APP_REACT_API_URL=mock pnpm e2e` ([e2e.md](e2e.md#run-locally)). Why: [T0040-check-builds-load-env-profile](decisions/T0040-check-builds-load-env-profile.md).

The dev server, `pnpm build:app` and deploys take no profile: they load the `.local` files and your real values, and the dev server also loads `.env.dev-server` ([env.md](env.md#which-env-files-load)). A deploy workflow checks env guards and page split on the build it ships, so there they take no profile either.

| Profile    | Env files the build loads                                                                 | E2E tests              |
| ---------- | ----------------------------------------------------------------------------------------- | ---------------------- |
| `bare`     | `.env`, `.env.<BUILD_ENVIRONMENT>`, `.env.profile` (placeholders)                         | all except `@features` |
| `features` | `.env`, `.env.<BUILD_ENVIRONMENT>`, `.env.profile`, `.env.profile.features` (fake values) | all                    |
| none       | `.env`, `.env.local`, `.env.<BUILD_ENVIRONMENT>`, `.env.<BUILD_ENVIRONMENT>.local`        | none: E2E uses `bare`  |

The files are in `packages/web/`. A dev server on a profile, as in `verify-dev.yml` on `bare`, also loads `.env.dev-server` after `.env.<BUILD_ENVIRONMENT>`, without its `.local` twin. Shell and CI variables still win over every file.

## Run a check on a profile

Without `BUILD_PROFILE`, the four `pnpm` checks run on `bare`. Set it for the one command, never in `.env`: there it would also reach `pnpm deploy:aws` and ship the fake values.

```bash
BUILD_PROFILE=features pnpm e2e               # builds BUNDLER's app, serves its preview, runs the tests
BUILD_PROFILE=features pnpm check:size        # builds every bundler app first
BUILD_PROFILE=features pnpm check:env-guards  # the same
BUILD_PROFILE=features pnpm check:page-split  # the same
BUILD_PROFILE=bare pnpm build:app             # or preview:app, to look at one build
```

Each check builds first through Turbo, which caches each profile's build separately. Each app empties its `dist/` before its build ([T0018-clear-dist-before-build](decisions/T0018-clear-dist-before-build.md)), so a check never runs on a leftover build of the other profile. On `features`, `check:size` and `check:env-guards` fail if Sentry's code is missing from the build. How to run E2E: [e2e.md](e2e.md).

CI runs each check once per profile: `Verify: Build` has a `Build + E2E (<bundler>, <profile>)` job for every bundler and profile, which builds with the placeholder API address, checks size, env guards and page split, and runs the full E2E suite on that build. `Verify: Mock` checks the build with the mock inside ([e2e.md](e2e.md#what-ci-runs)).

## Add an optional feature

Put its fake values in [`packages/web/.env.profile.features`](../../packages/web/.env.profile.features), so the `features` build turns it on. `pnpm test` fails while an optional key in [`env-schema.ts`](../../packages/client-types/env-schema.ts) is missing from that file. An E2E test that needs the feature gets `{ tag: '@features' }`, as [`tests/web-vitals.spec.ts`](../../packages/e2e/tests/web-vitals.spec.ts) does.

Values in `.env.profile.features` are committed: use fake ones that send nothing, as the Sentry DSN does (E2E tests answer every request to Sentry in the browser).

## Add an address variable

Put a fake value with a `.test` host, which never resolves, in [`packages/web/.env.profile`](../../packages/web/.env.profile), so no check build calls the real address. `pnpm test` fails while `.env`, a stage's file or `.env.dev-server` sets a key to an `http(s)` address that `.env.profile` doesn't set.
