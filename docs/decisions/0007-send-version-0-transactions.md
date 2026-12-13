# Sends build version 0 transactions, not the plugin's default version 1

- Status: accepted
- Date: 2026-12-04

## Context

The wallet page sends SOL with `client.sendTransaction` from `@solana/kit-plugin-rpc`, whose planner builds version 1 transactions unless `transactionConfig.version` says otherwise ([its README](https://github.com/anza-xyz/kit-plugins/tree/main/packages/kit-plugin-rpc), `rpcTransactionPlanner` options).

Version 1 ([SIMD-0385](https://github.com/solana-foundation/solana-improvement-documents/pull/385)) is active on mainnet since September 15, 2026, and on devnet and testnet. It raises the transaction size limit from 1,232 to 4,096 bytes and moves resource limits into the message. Version 0 and legacy keep working: per the [Solana upgrade guide](https://solana.com/upgrades/larger-transaction-sizes), "applications and wallets that don't need the larger size are unaffected", and sending version 1 is opt-in.

The wallet signs the transaction, and wallets sign version 1 unevenly, as of 2026-12-04:

- Backpack signs it ([Solana Compass, 2026-10-02](https://solanacompass.com/news/backpack-wallet-adds-solana-v1-transaction-support-and-launches-ai-search)).
- Phantom's Chrome extension 26.31.0 fails with "Reached end of buffer unexpectedly" ([phantom-connect-sdk#407](https://github.com/phantom/phantom-connect-sdk/issues/407), open). [One developer](https://dev.to/solstack/moving-a-solana-dapp-to-v1-transactions-and-what-broke-in-real-wallets-40c5) saw a Phantom phone build sign one in November.
- Ledger can't, even through Phantom ([Phantom docs](https://docs.phantom.com/developer-powertools/wallet-standard)).
- Solflare has announced no support.

Nothing in Kit 8.6.0 or the 0.23.0 plugins reads the wallet's `supportedTransactionVersions` before signing, so with the default a version 1 transaction reaches wallets that can't sign it.

## Decision

`createWalletClient` (`packages/web/src/lib/wallet/client.ts`) passes `transactionConfig: { version: 0 }` to `solanaRpc`. Every send builds a version 0 transaction, whichever wallet is connected.

## Rejected

- The plugin's default, version 1: wallets that can't sign it fail the send, as Phantom's extension does. Its limits default to zero, so the plugin sets them from a simulation; Kit 8.6.0 writes the measured data size without rounding it up, which the upgrade guide warns can fail a transfer to a wallet created between simulation and send.
- Version 1 for wallets that list it in `supportedTransactionVersions`, version 0 otherwise: the way the upgrade guide and Phantom's docs describe, but a transfer needs nothing version 1 adds, and the app would carry and test two send paths.
- Legacy: it works for a transfer too, but can't use address lookup tables, which version 0 keeps open for later sends.

## Consequences

- Sends work with every wallet listed above, Ledger through Phantom included.
- A send that needs more than 1,232 bytes needs a new record, and with it the per-wallet check from the second rejected option.
- The fake wallet (`packages/core/src/solana/mocks/fake-wallet.ts`) signs only legacy and version 0, and the mocked API's `simulateTransaction` returns no `loadedAccountsDataSize`, which Kit needs to estimate a version 1 send. Both must change before tests can cover a version 1 send.
