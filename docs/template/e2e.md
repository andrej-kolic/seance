# Playwright E2E

How to run and extend the Playwright regression tests for `@repo/web`. [T0003-e2e-on-preview-build](decisions/T0003-e2e-on-preview-build.md).

## Run locally

```bash
unset TARGET_URL                            # a leftover dev URL would send E2E to the dev server
pnpm --filter @repo/e2e install:browsers    # first run only
pnpm e2e                                    # the bare profile; add --ui or --headed
BUILD_PROFILE=features pnpm e2e             # the features profile
```

`pnpm e2e` builds the app named by `BUNDLER` in `.env` with placeholder RPC addresses, one per network, starts its preview, runs the tests and stops the preview. `BUILD_PROFILE` sets the [build profile](build-profiles.md) for both the build and the tests; without it, the profile is `bare`. It fails if a preview of that app is already running: that one may be another profile's build. Extra flags go to Playwright.

The tests answer the app's API requests themselves, with the mock from `@repo/core`: [T0021-e2e-mocks-the-api](decisions/T0021-e2e-mocks-the-api.md). The app's own mock, which the dev server and demo site use, has its own tests, on a build of its own:

```bash
APP_REACT_RPC_URL_DEVNET=mock APP_REACT_RPC_URL_TESTNET=mock pnpm e2e   # runs only the @in-app-mock tests
```

No test sends anything to Sentry: `features` builds with a fake DSN, and `packages/e2e/fixtures/app-target.ts` answers every request to Sentry inside the test browser, also on a preview built with your DSN.

## Run against another bundler

```bash
unset TARGET_URL
BUNDLER=web-rspack pnpm e2e
```

## Run against a preview that is already up

```bash
BUILD_PROFILE=bare APP_REACT_RPC_URL_DEVNET=https://rpc.example.test/devnet APP_REACT_RPC_URL_TESTNET=https://rpc.example.test/testnet pnpm preview:app   # the build the tests expect
TARGET_URL=http://localhost:<previewPort> pnpm e2e   # in another terminal
```

A plain `pnpm preview:app` has the mock inside, unless your `.env.local` sets an RPC address, so on that one run `APP_REACT_RPC_URL_DEVNET=mock APP_REACT_RPC_URL_TESTNET=mock pnpm e2e` with the `TARGET_URL`.

With `TARGET_URL`, E2E builds and starts nothing, and tests whatever runs there: for a `features` build, add `BUILD_PROFILE=features`, and for a build with other RPC addresses than the placeholders in `packages/e2e/lib/rpc-urls.ts`, add that build's `APP_REACT_RPC_URL_DEVNET`, `_TESTNET` and `_MAINNET`. `previewPort` is in `apps/<BUNDLER>/package.json`; URL rules are in [`docs/template/app-url.md`](app-url.md).

## Add a test

1. Assert page regions with `getByTestId`, using values from the [registry](component-validation-contract.md#registry). Use `getByRole` and `getByText` for user flows (clicks, forms, navigation).
2. Put page selectors and actions in a page class under `packages/e2e/pages/` (like `app.page.ts`).
3. Write the spec in `packages/e2e/tests/`, using the `test` fixture from `packages/e2e/fixtures/app-target.ts`; `pnpm lint` fails on a test that imports `test` from Playwright instead, since that test could send to Sentry or the API. A test that needs an optional feature, such as Sentry, gets `{ tag: '@features' }`, as `tests/web-vitals.spec.ts` does; it then runs only on the `features` build.
4. Every test fails if the app asks the API for something the mock doesn't know. To change an address's replies, before the page opens:

   ```ts
   // Replaces this address's replies for the whole test; add `{ once: true }` as the third
   // argument to replace only the first (`network` is a fixture).
   network.use(
     http.get(
       `${RPC_URLS.devnet}/some-path`,
       () => new HttpResponse(null, { status: 500 }),
     ),
   );
   ```

   Every account starts with 1.5 SOL on every network. Like a real network, the mock refuses a send the sender can't pay for, one that leaves an account with less than 0.00089088 SOL but not empty, and one sent twice. `resetBalances({ [address]: lamports })`, from `@repo/core/mocks/handlers`, gives one another balance, and `resetBalances({}, { testnet: { [address]: lamports } })` gives it one on that network only, as [`tests/wallet.spec.ts`](../../packages/e2e/tests/wallet.spec.ts) does. Every account also has three sample transactions, and `resetTransactions` gives one others the same way. `network.use(failRpcMethod(url, method))` fails one RPC method, `{ once: true }` only its first request. A test that connects a wallet adds the fake one first, with `addFakeWallet()` from [`pages/wallet.page.ts`](../../packages/e2e/pages/wallet.page.ts). It signs with a new key each test and returns it: key mock data by its `address`. [0006-test-wallet-signs-with-a-new-key-per-test](../decisions/0006-test-wallet-signs-with-a-new-key-per-test.md).

## Test on a real API

The template ships no such tests: it has no real API. The mock can't prove that login cookies, CORS (the API letting the app's address call it) and proxies work, or that it still matches the API. Once your project has an API, add a few tests on it:

1. Cover only the most important user paths. Leave every other case, such as errors and empty lists, to the mocked tests.
2. Use an API copy only tests use, or a staging one whose data you control, never production ([why](https://martinfowler.com/articles/practical-test-pyramid.html)).
3. Give them their own fixture: the one in `app-target.ts` answers every API request.
4. Create each test's data with Playwright's [`request` fixture](https://playwright.dev/docs/api-testing), and delete it afterwards, so tests can run in any order.
5. Run them after a merge or daily, so an API outage doesn't block pull requests.

The API functions in `@repo/core` check every reply they receive, so a renamed field fails these tests. A rule that differs, such as an address only the API refuses, can stay hidden. If the API has an OpenAPI spec, typing the handlers from it, as [crates.io does](https://github.com/rust-lang/crates.io/blob/d217167aff/packages/crates-io-msw/utils/openapi-http.ts), catches a mock that no longer matches.

## What CI runs

[`.github/workflows/verify-build.yml`](../../.github/workflows/verify-build.yml) runs the full suite on every bundler, once per build profile, on the build its size and env guard checks ran on, in jobs named `Build + E2E (<bundler>, <profile>)`. [`.github/workflows/verify-mock.yml`](../../.github/workflows/verify-mock.yml) runs the `@in-app-mock` tests in jobs named `Mock + E2E (<bundler>, <profile>)`: on PRs that change the mock or `pnpm-lock.yaml`, every bundler on `bare`; run by hand, both profiles. It is not a required check: [T0032-ci-checks-the-build-without-the-mock](decisions/T0032-ci-checks-the-build-without-the-mock.md). [`.github/workflows/verify-dev.yml`](../../.github/workflows/verify-dev.yml) runs the `@smoke` test on every bundler's dev server, in jobs named `E2E smoke test (<bundler>)`. All three use the Playwright container that matches the catalog version, and upload the report and traces on failure.

The GitHub repo variable `DEFAULT_BUNDLER` (`web-vite`, `web-rspack` or `web-esbuild`) doesn't affect E2E: it picks the app that the deploy and trace workflows use by default.
