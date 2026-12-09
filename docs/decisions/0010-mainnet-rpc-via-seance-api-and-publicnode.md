# Mainnet HTTP goes through seance-api, its WebSocket through PublicNode

- Status: accepted
- Date: 2026-12-09

## Context

Solana's public mainnet RPC answers 403 to any request with a browser `Origin`, over HTTP and WebSocket, so mainnet doesn't work from the page. The [seance-api](https://github.com/andrej-kolic/seance-api) proxy holds an RPC provider's key and answers HTTP calls, but can't serve the WebSocket that confirms a send. Kit derives that WebSocket from the RPC address (`wss` for `https`) unless it is given one.

## Decision

- `APP_REACT_RPC_URL_MAINNET` is seance-api: `https://seance-api-staging.andrejkolic.com` in `packages/web/.env.staging`, `https://seance-api.andrejkolic.com` in `.env.production`. `.env.development` sets no mainnet: the development stage runs on the mocked RPC, which has none.
- A new optional variable, `APP_REACT_RPC_SUBSCRIPTIONS_URL_MAINNET`, sets mainnet's WebSocket; both files set it to PublicNode's free `wss://solana-rpc.publicnode.com`. `createWalletClient` passes it to Kit as `rpcSubscriptionsUrl`. Devnet and testnet have none and keep the derived address.
- The AWS `Content-Security-Policy` allows both seance-api hosts over `https://` and PublicNode over `wss://`.
- A signed send whose confirming WebSocket failed (Kit's `SOLANA_ERROR__RPC_SUBSCRIPTIONS__*` codes) shows "Could not confirm the transfer", with the reason and an Explorer link, instead of "Could not send" (`unconfirmedSignature` in `packages/core/src/wallet/errors.ts`): Kit sends before it confirms, so a PublicNode outage would otherwise report a landed transfer as failed. Every other failure, an HTTP error on the send included, still says "Could not send".

## Rejected

- Solana's public `wss://api.mainnet-beta.solana.com`: it refuses a browser `Origin` too.
- Other free WebSocket endpoints: PublicNode was the only one tested that accepts a browser `Origin`.
- PublicNode's address as a constant in code: the `features` build, whose mainnet E2E test answers a placeholder address, would then open the real PublicNode. An env variable lets `.env.features` set a placeholder.

## Consequences

- Mainnet sends depend on PublicNode, a free service with no agreement: when it is down, transfers still land but the form can't confirm them.
- Staging and production builds list mainnet; the dev server doesn't.
- The AWS header needs an infrastructure deploy (`Deploy: AWS: Infrastructure`) before mainnet works there.
- A GitHub variable `APP_REACT_RPC_URL_MAINNET` replaces only the HTTP address; the stage's file still sets the WebSocket.
- Moving the WebSocket to seance-api or a paid provider changes only the env files and `connect-src`.
