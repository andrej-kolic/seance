# Transfers come from balance changes, and a page asks every address the account uses

- Status: accepted
- Date: 2026-12-17

## Context

The transactions list must say sent or received, how much, of which coin or token, and to or from whom, on every network, through plain RPC methods. Mainnet runs on Helius's free plan. A token transfer names the recipient's token account, not its wallet, so `getSignaturesForAddress` on the wallet misses every token it received.

## Decision

- Direction, amount and counterparty come from the account's balances before and after the transaction (`preBalances`/`postBalances`, `preTokenBalances`/`postTokenBalances`), as Solana's [exchange guide](https://solana.com/docs/defi/exchange) does for deposits ([`transfer.ts`](../../packages/core/src/account/transfer.ts)).
- A page asks `getSignaturesForAddress` for the wallet and each of its token accounts, merges them newest first and keeps one `before` cursor per address, then loads each row with `getTransaction` ([`api.ts`](../../packages/core/src/account/api.ts)).

## Rejected

- Helius's one-call `getTransactionsForAddress`: paid plans only.
- Signatures for the wallet only: misses every token received.

## Consequences

- A swap or other multi-asset transaction shows as `other`, with the net SOL change, fee included.
- Transfers through a token account the user has since closed don't show.
- A page costs one `getSignaturesForAddress` per address plus 5 `getTransaction`: 8 requests with 2 tokens.
- A failed tokens load fails the transactions too, since the token accounts come from it.
- Mainnet needs seance-api to forward `getTransaction`.
