# The dashboard at `/` replaces `/wallet`, with its own Connect button

- Status: accepted, supersedes [0011-header-picks-network-and-wallet-on-every-page](0011-header-picks-network-and-wallet-on-every-page.md)
- Date: 2026-12-14

## Context

[0011-header-picks-network-and-wallet-on-every-page](0011-header-picks-network-and-wallet-on-every-page.md) keeps the wallet's balance, tokens, transactions and forms on `/wallet`, which points to the header's Connect button when no wallet is connected. `/` showed only an intro, so a visitor saw nothing of the wallet until they found `/wallet`.

## Decision

- `/` is the dashboard: balance, one Send form, Sign message, tokens and recent transactions, in [`packages/web/src/pages/home/`](../../packages/web/src/pages/home).
- With no wallet connected, it shows an intro and the same sections disabled, with its own Connect button that opens the same menu of installed wallets as the header's.
- `/wallet` redirects to `/`, replacing the history entry, so saved links still work.
- The rest is as in 0011.

## Rejected

- Keep `/wallet` and link to it from `/`: a visitor still sees nothing of the wallet on the first page.
- Point the disconnected dashboard to the header's Connect button, as `/wallet` did: the page's main action would sit in a corner, away from the sections it unlocks.

## Consequences

- With no wallet connected, the page shows two Connect buttons: the header's and the dashboard's. Tests that connect click the header's (`connect()` in `packages/web/test/wallet-page-setup.ts`).
- The first visit to `/` loads the wallet features' code, which only `/wallet` loaded before.
- The `/wallet` redirect drops search params and the hash; no route reads either.
