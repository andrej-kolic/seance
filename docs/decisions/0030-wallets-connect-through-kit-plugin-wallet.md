# Wallets connect through `@solana/kit-plugin-wallet`, not `@solana/react`'s wallet hooks

- Status: accepted, supersedes 0029
- Date: 2026-12-01

## Context

[0029](0029-wallet-kit-and-wallet-standard.md) connected wallets with `@solana/react`'s Wallet Standard hooks (Wallet Standard is the protocol Phantom and other Solana wallets use to announce themselves to a page). Kit now builds apps around a client with plugins, and its own React example uses `@solana/kit-plugin-wallet` for wallets. Sending SOL (step 5.4) is where the two differ. With the plugin, one `client.sendTransaction([instruction])` call gets a blockhash, signs, sends and confirms. With `@solana/react`'s hooks, the app builds the transaction by hand in about 15 lines and still has to confirm it. A prototype of sending and airdrop on the vite build put the wallet page at 16.10 kB with `@solana/react` and 31.80 kB with the plugin (Brotli), and all JavaScript at 137.42 kB and 155.75 kB, against a 165 kB limit.

The rest of 0029 still holds: E2E runs without a wallet extension, and chain calls that need no wallet belong in `@repo/core` ([0019](../template/decisions/0019-shared-core-package.md)).

## Decision

- `@repo/web` finds and connects wallets through one Kit client with a `@solana/kit-plugin-wallet` plugin, built in `features/wallet/client.ts`. Components read it with the plugin's state hooks: `useWallets`, `useConnectedWallet`, `useIsWalletReady`.
- A change calls a client method from `useMutation`, or from `useActionState` when it changes no server data, such as connect and disconnect ([0026](../template/decisions/0026-server-state-with-tanstack-query.md)). The `useAction`-based hooks (`useConnect`, `useDisconnect`, `useSendTransaction`, `useAirdrop`) are not used: they track the change outside TanStack Query.
- Sending moves the client to `walletSigner` and adds `@solana/kit-plugin-rpc`'s `solanaDevnetRpc`. The client's `airdrop` is not used.
- `@repo/core` still calls the Solana RPC with `@solana/kit` for the balance, recent transactions and airdrop. Its mocked API answers them with MSW.
- E2E tests still register a fake Wallet Standard wallet in the page.

## Rejected

- Keeping `@solana/react`'s wallet hooks: about 16 kB smaller once sending exists, but every send builds and confirms its transaction by hand. It also lacks the plugin's checks: safe reconnect when two wallets share a name, accounts whose public key doesn't match their address, and wallet icons loaded from a URL.
- Phantom's React SDK: rejected in 0029, for reasons that still hold.

## Consequences

- The wallet page grows from 10.23 to 19.81 kB now and to about 32 kB with sending. The size limits rise with this change: JavaScript 165 → 178 kB, everything downloaded 268 → 308 kB (`packages/dev-tools/config/size-limit.ts`).
- A wallet without `standard:disconnect` can connect; Disconnect only makes the app forget it. A failed disconnect also forgets the account and shows the error.
- Vitest's jsdom tests load the plugin's browser build (`packages/web/vitest.config.ts`); its Node build never finds a wallet.
- Confirming a send uses WebSocket subscriptions, so 5.4's E2E needs WebSocket handlers in the mocked API.
- The plugins are pre-1.0 and may break on a minor release: they are pinned exactly, and `@solana/kit-plugin-*` versions move together.
