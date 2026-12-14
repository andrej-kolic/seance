# Solana RPC addresses and the mocked RPC

Séance replaces the template's `APP_REACT_API_URL` with one RPC address per Solana network, as the Solana Foundation's templates do. This page takes the place of the template's [mocked API section](template/env.md#the-mocked-api) and of its `APP_REACT_API_URL` commands. [0005-page-picks-the-solana-network](decisions/0005-page-picks-the-solana-network.md).

## The variables

`APP_REACT_RPC_URL_DEVNET` and `APP_REACT_RPC_URL_TESTNET` are required, each a URL or `"mock"`; `APP_REACT_RPC_URL_MAINNET` is a URL or unset, and the network dropdown in the header ([0011-header-picks-network-and-wallet-on-every-page](decisions/0011-header-picks-network-and-wallet-on-every-page.md)) lists mainnet only when it is set. `"mock"` starts the mocked RPC (MSW) in the browser before the app renders, answering that network at `/api/<network>` on the app's own address: in the dev server and in every build that keeps it. [`packages/web/.env`](../packages/web/.env) sets devnet and testnet to `"mock"`; [`.env.staging`](../packages/web/.env.staging) and [`.env.production`](../packages/web/.env.production) set Solana's public addresses. A missing or empty devnet or testnet value fails the build. The `if` in [`optional-features.ts`](../packages/web/src/app/optional-features.ts) follows the [env guard rules](template/env.md#leave-code-out-of-builds-without-a-value):

```ts
if (
  import.meta.env.APP_REACT_RPC_URL_DEVNET === 'mock' ||
  import.meta.env.APP_REACT_RPC_URL_TESTNET === 'mock'
) {
  try {
    const { createWorker } = await import('@repo/core/mocks/browser');
    await createWorker({ rpcUrls: mockedRpcUrls }).start(…);
    await installDemoWallet();
  } catch (error) { … }
}
```

The apps import that file, so the `await` makes them render only once the mock answers. Every page downloads MSW before it shows. A failed start is logged and the apps render without the mock, so only its pages fail.

`installDemoWallet` lists a "Demo wallet" that accepts only the mocked networks: its key is in the repo ([`fake-wallet.ts`](../packages/core/src/solana/mocks/fake-wallet.ts)), so it must never sign for a real RPC. With devnet mocked and mainnet real, the Connect menu lists it on devnet and not on mainnet. Why: [0016-demo-wallet-fixed-key-on-mocked-networks](decisions/0016-demo-wallet-fixed-key-on-mocked-networks.md).

## Use a real RPC

1. The same one for every stage: replace `"mock"` in `.env` with the URL.
2. One per stage: delete the line from `.env` and set the URL in each stage's file. A stage without one then fails its build; with `"mock"` left in `.env`, it would show fake data.
3. On your machine: set the URL in `.env.local`, or in the stage's twin, such as `.env.staging.local`, when the stage's file sets one.
4. For one build: `APP_REACT_RPC_URL_DEVNET=https://api.devnet.solana.com pnpm build:app`.
5. For deploys from GitHub: set the variable `APP_REACT_RPC_URL_DEVNET`, `_TESTNET` or `_MAINNET` (Settings > Secrets and variables > Actions > Variables). It beats the files; unset or empty, they decide. For one stage, set it on that stage's GitHub environment (Settings > Environments); that beats the repo's variable.

Mainnet's address must be a proxy that holds an RPC provider's key: Solana's public mainnet address is "not intended for production" ([Solana docs](https://solana.com/docs/references/clusters)), and a key in the page is public.

## Mainnet

Mainnet's HTTP calls go through the [seance-api](https://github.com/andrej-kolic/seance-api) proxy, and the WebSocket that confirms a send goes to PublicNode, because the proxy answers only HTTP. [0010-mainnet-rpc-via-seance-api-and-publicnode](decisions/0010-mainnet-rpc-via-seance-api-and-publicnode.md).

| Stage file                                           | `APP_REACT_RPC_URL_MAINNET`                  | `APP_REACT_RPC_SUBSCRIPTIONS_URL_MAINNET` |
| ---------------------------------------------------- | -------------------------------------------- | ----------------------------------------- |
| [`.env.staging`](../packages/web/.env.staging)       | `https://seance-api-staging.andrejkolic.com` | `wss://solana-rpc.publicnode.com`         |
| [`.env.production`](../packages/web/.env.production) | `https://seance-api.andrejkolic.com`         | `wss://solana-rpc.publicnode.com`         |

`.env.development` sets neither: the development stage (the dev server, and CI's builds of a pull request) runs on the mocked RPC, which has no mainnet, so its page doesn't list mainnet. To try mainnet there, set both in `.env.development.local`.

`APP_REACT_RPC_SUBSCRIPTIONS_URL_MAINNET` is a `ws://` or `wss://` URL, or unset: then the WebSocket is mainnet's address with `wss` for `https`. A GitHub variable `APP_REACT_RPC_URL_MAINNET` replaces only the HTTP address; the stage's file still sets the WebSocket.

When a send is signed and sent but the WebSocket that confirms it fails, for example because PublicNode is down, the form says it could not confirm the transfer, with the reason, and links it on Solana Explorer, instead of saying it failed: the transfer may have landed. Any other failure, such as an HTTP error on the send itself, still says "Could not send".

On AWS, the site's `Content-Security-Policy` header lets the page call only its own address, Solana's public devnet and testnet RPCs, mainnet's two seance-api addresses and PublicNode's WebSocket, and Sentry. With another RPC URL, add its origin to `connect-src` in [`cloudfront-site.yaml`](../infra/aws/templates/cloudfront-site.yaml) twice, as `https://` and as `wss://`, and deploy the AWS infrastructure (`Deploy: AWS: Infrastructure`). Without the first the browser blocks every RPC request; without the second, the WebSocket that confirms a send. A network with its own WebSocket address needs that one instead of the `wss://` form.

## Checks build with placeholder addresses

`pnpm e2e`, `pnpm check:size`, `pnpm check:env-guards` and `pnpm check:page-split` build with placeholder RPC addresses, one per network and one for mainnet's WebSocket, so without the mocked RPC, as production ships, and never with the stage's real addresses, unless the shell sets `APP_REACT_RPC_URL_DEVNET`, `_TESTNET`, `_MAINNET` or `APP_REACT_RPC_SUBSCRIPTIONS_URL_MAINNET`. The placeholders are in [`packages/web/.env.profile`](../packages/web/.env.profile), which every build with `BUILD_PROFILE` set loads, and `pnpm test` fails when an address variable lacks one. [T0040-check-builds-load-env-profile](template/decisions/T0040-check-builds-load-env-profile.md).

- Setting both to `mock` puts the mock in. `pnpm check:size` then counts MSW's code as the app's and fails the JavaScript limit.
- Every build on a profile, `BUILD_PROFILE=bare pnpm build:app` included, gets the placeholders. A build without one ships the mock while `packages/web/.env` sets both to `"mock"` and the stage's file keeps it; `.env.staging` and `.env.production` replace both with Solana's public addresses, and set mainnet's seance-api address, so builds on those stages list mainnet.
- `Verify: Build` and a plain `pnpm check:env-guards` build with the placeholders; `APP_REACT_RPC_URL_DEVNET=mock APP_REACT_RPC_URL_TESTNET=mock pnpm check:env-guards` checks the mock's module.

## E2E commands

The app's own mock, which the dev server and demo site use, has its own tests, on a build of its own:

```bash
APP_REACT_RPC_URL_DEVNET=mock APP_REACT_RPC_URL_TESTNET=mock pnpm e2e   # runs only the @in-app-mock tests
```

Against a preview that is already up:

```bash
BUILD_PROFILE=bare pnpm preview:app                  # the build the tests expect
TARGET_URL=http://localhost:<previewPort> pnpm e2e   # in another terminal
```

A plain `pnpm preview:app` has the mock inside, unless your `.env.local` sets an RPC address, so on that one run `APP_REACT_RPC_URL_DEVNET=mock APP_REACT_RPC_URL_TESTNET=mock pnpm e2e` with the `TARGET_URL`. For a build with other RPC addresses than the placeholders, add that build's `APP_REACT_RPC_URL_DEVNET`, `_TESTNET` and `_MAINNET`.
