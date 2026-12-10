# The page picks the Solana network, with one RPC address per network in each build

- Status: superseded by [0011-header-picks-network-and-wallet-on-every-page](0011-header-picks-network-and-wallet-on-every-page.md)
- Date: 2026-12-02

## Context

[0004-wallets-connect-through-kit-plugin-wallet](0004-wallets-connect-through-kit-plugin-wallet.md) builds one wallet client bound to `solana:devnet`, and the build sets one RPC address, `APP_REACT_API_URL`. Deploys keep the mocked RPC from `packages/web/.env`, so a connected wallet shows the mock's 1.5 SOL.

A wallet can't tell a page which network it is on: Wallet Standard's `chains` lists the networks a wallet supports, not the one it uses. Kit's [example app](https://github.com/anza-xyz/kit/tree/main/examples/react-app) and the Solana Foundation's [templates](https://github.com/solana-foundation/templates) let the page pick it.

Solana's public mainnet address is "not intended for production" ([Solana docs](https://solana.com/docs/references/clusters)), and a provider's key in the page would be public, so mainnet needs a proxy that holds the key. The repo has no server.

## Decision

- The user picks devnet, testnet or mainnet on `/wallet`. The choice is a setting in the settings store (`packages/core/src/settings/store.ts`), devnet by default; a saved network the build has no address for falls back to devnet.
- Each network gets its own wallet client, `walletWithoutSigner({ chain })`, rebuilt on a switch, and sending will use `walletSigner` with the selected network's RPC. The balance query's key and address include the network, which comes from the wallet client in use, not from the setting.
- A build sets one RPC address per network, as the Solana Foundation's templates do (`VITE_RPC_URL_DEVNET`, `_TESTNET`, `_MAINNET`): `APP_REACT_RPC_URL_DEVNET` and `APP_REACT_RPC_URL_TESTNET` are required, each `"mock"` or a URL; `APP_REACT_RPC_URL_MAINNET` is a URL or unset, and mainnet shows only when it is set. They replace `APP_REACT_API_URL`.
- The mocked RPC starts when any address is `"mock"` and answers each network at `/api/<network>`. E2E and unit tests answer one placeholder address per network.
- [0004-wallets-connect-through-kit-plugin-wallet](0004-wallets-connect-through-kit-plugin-wallet.md)'s other choices stay: the wallet plugin, changes through `useMutation` or `useActionState`, chain calls in `@repo/core`, and a fake wallet in E2E.

## Rejected

- Devnet only, as before: the page would still show devnet SOL for a wallet set to mainnet, with no way to change it.
- One `APP_REACT_API_URL` with modes (`"mock"`, Solana's public addresses, or a proxy's base URL called as `<base>/<network>`): it keeps the variable's name, but the `<base>/<network>` layout is made up. Helius's own [key-hiding proxy](https://github.com/helius-labs/helius-rpc-proxy/blob/main/src/index.ts) serves mainnet at `/` and sends every other path to its REST API.

## Consequences

- Staging and production set Solana's public devnet and testnet addresses in `packages/web/.env.staging` and `.env.production`, and stop showing mock data. The AWS `Content-Security-Policy` must allow them in `connect-src`, which needs an infrastructure deploy.
- Mainnet waits for a proxy, which is separate work.
- The GitHub variable `APP_REACT_API_URL` and every file that names it change: the env schema, the deploy workflows, the build action, the E2E setup, the size check and the docs.
- Switching to a network the connected wallet doesn't support makes the plugin forget the saved connection.
- The fake wallet supports all three networks, so it stays listed after a switch.
