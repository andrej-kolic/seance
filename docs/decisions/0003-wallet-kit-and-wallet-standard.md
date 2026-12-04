# Wallets connect through `@solana/kit` and Wallet Standard, not Phantom's SDK

- Status: superseded by [0004-wallets-connect-through-kit-plugin-wallet](0004-wallets-connect-through-kit-plugin-wallet.md)
- Date: 2026-12-01

## Context

Séance connects to the Phantom wallet on Solana devnet to show the balance and recent transactions, sign a message, send SOL and request an airdrop. The E2E tests must run without a wallet extension, on all three bundlers, within the bundle size limits. Chain calls that need no wallet belong in `@repo/core`, which allows `fetch` but not `window` or React ([T0019-shared-core-package](../template/decisions/T0019-shared-core-package.md)).

## Decision

- `@repo/core` calls the Solana RPC with `@solana/kit`: balance, recent transactions, airdrop. Its mocked API answers these JSON-RPC calls with MSW, like any other endpoint.
- `@repo/web` finds and connects wallets through Wallet Standard (the protocol Phantom and other Solana wallets use to announce themselves to a page), with the hooks from `@solana/react`, including its TanStack Query hooks from `@solana/react/query` (`useSignMessage`, `useSignAndSendTransaction`).
- The E2E tests register a fake Wallet Standard wallet in the page, so they need no extension.

## Rejected

- Phantom's React SDK (`@phantom/react-sdk` 2.0.5): it brings in axios, `buffer`, jose and tweetnacl, so each bundler needs a Node `Buffer` setup and every page grows; it documents no mock for tests. Its main addition, Google and Apple login through an embedded wallet, needs an App ID, and the Phantom Portal is not accepting new applications.

## Consequences

- Any Wallet Standard wallet can connect, not only Phantom; the UI names Phantom but does not check which wallet is used.
- No Google or Apple login.
- `@solana/kit` and `@solana/react` release together and are pinned to the same version.
