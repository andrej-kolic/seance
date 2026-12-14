# The header picks the network and connects the wallet on every page

- Status: superseded by [0015-dashboard-at-root-replaces-wallet-page](0015-dashboard-at-root-replaces-wallet-page.md)
- Date: 2026-12-10

## Context

[0005-page-picks-the-solana-network](0005-page-picks-the-solana-network.md) puts the network dropdown on `/wallet`, and `/wallet` holds the only Connect buttons. Coming pages, such as one for NFTs, need the same network and the same connected wallet.

## Decision

- The header holds the network dropdown and a Connect button that opens a menu of the installed wallets; once connected, it shows the shortened address and Disconnect. `/wallet` points to that button when no wallet is connected.
- `WalletClientProvider` wraps every page in `packages/web/src/pages/layout/index.tsx` and loads with the first page, as in Kit's example app and the RainbowKit and wagmi docs. The JS a visitor downloads before the first page shows grows from 91.4 to 148.0 kB on web-vite and from 98.5 to 170.8 kB on web-esbuild (brotli).
- The rest is as in 0005.

## Rejected

- A provider loaded with `React.lazy` around the header's wallet part and the page: every page would wait for the wallet code to load, even a page that doesn't use it.
- One wallet client per network, kept in a module and shared by a provider in the header and one in each page, as Solana Explorer does: it needs the most code, and it only makes the first page load smaller, which no check requires today.
- The network in the address (`?cluster=`), as Solana Explorer does: Explorer's pages are shared links to any address; Séance shows the visitor's own wallet.

## Consequences

- Every page loads the wallet code. The size check counts all of web-esbuild's JS, lazy files included: 175.8 of its 178 kB limit, so the next wallet feature may need a higher limit.
- The network still lives in the settings store.
