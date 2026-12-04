# Wallets connect through `@solana/kit-plugin-wallet`, not `@solana/react`'s wallet hooks

- Status: superseded by [0005-page-picks-the-solana-network](0005-page-picks-the-solana-network.md)
- Date: 2026-12-01

## Context

[0003-wallet-kit-and-wallet-standard](0003-wallet-kit-and-wallet-standard.md) connected wallets with `@solana/react`'s Wallet Standard hooks. Kit now builds apps around one client extended with plugins, and its [React example](https://github.com/anza-xyz/kit/tree/main/examples/react-app) connects wallets with `@solana/kit-plugin-wallet`.

The difference shows when the app sends SOL, which it will. With the plugin, one `client.sendTransaction([instruction])` call fetches a recent blockhash, signs, sends and waits for confirmation. With `@solana/react`'s hooks, the app builds the transaction itself in about 15 lines and confirms it separately.

[0003-wallet-kit-and-wallet-standard](0003-wallet-kit-and-wallet-standard.md)'s other choices still hold: E2E runs without a wallet extension, and chain calls that need no wallet belong in `@repo/core` ([T0019-shared-core-package](../template/decisions/T0019-shared-core-package.md)).

## Decision

- `@repo/web` finds and connects wallets through one Kit client with a `@solana/kit-plugin-wallet` plugin, built in `packages/web/src/features/wallet/client.ts`. Components read it with the plugin's state hooks: `useWallets`, `useConnectedWallet`, `useWalletStatus`.
- A change calls a client method from `useMutation` ([T0026-server-state-with-tanstack-query](../template/decisions/T0026-server-state-with-tanstack-query.md)), or from `useActionState` when it changes no server data, as connect and disconnect do. The hooks built on `useAction` (`useConnect`, `useDisconnect`, `useSendTransaction`, `useAirdrop`) are not used: they keep the change's state outside TanStack Query.
- To send SOL, the client switches to the `walletSigner` plugin and adds `solanaDevnetRpc` from `@solana/kit-plugin-rpc`. Its `airdrop` method is not used.
- `@repo/core` still calls the Solana RPC with `@solana/kit` for the balance, recent transactions and airdrop, and its mocked API answers them with MSW.
- E2E tests still register a fake Wallet Standard wallet in the page.

## Rejected

- Keeping `@solana/react`'s wallet hooks: the wallet page would stay about half the size, but every send would build and confirm its transaction by hand. They also lack the plugin's checks: it won't reconnect when two wallets share the saved name, drops accounts whose public key doesn't match their address, and ignores wallet icons that load from a URL.
- Phantom's React SDK: rejected in [0003-wallet-kit-and-wallet-standard](0003-wallet-kit-and-wallet-standard.md), for reasons that still hold.

## Consequences

- The `/wallet` page's JavaScript grows from 10 to 20 kB (Brotli), and to about 32 kB once the app sends SOL. The size limits in `packages/dev-tools/config/size-limit.ts` rise: JavaScript 165 → 178 kB, everything downloaded 268 → 308 kB.
- A wallet without `standard:disconnect` can connect; Disconnect then only makes the app forget it. A failed disconnect also forgets the account, and the page shows the error.
- Vitest's jsdom tests load the plugin's browser build (`packages/web/vitest.config.ts`): its Node build never finds a wallet.
- Confirming a send uses RPC WebSocket subscriptions, so the mocked API will need WebSocket handlers for the send E2E test.
- The plugins are pre-1.0 and may break in a minor release, so they are pinned exactly, and all `@solana/kit-plugin-*` packages move to a new version together.
