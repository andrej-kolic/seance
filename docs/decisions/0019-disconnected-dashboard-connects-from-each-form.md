# The disconnected dashboard connects from each card's button

- Status: accepted, supersedes [0015-dashboard-at-root-replaces-wallet-page](0015-dashboard-at-root-replaces-wallet-page.md)
- Date: 2026-12-18

## Context

With no wallet connected, the dashboard greyed out the Send and Sign buttons without saying why, and the Tokens and Recent transactions cards said only "Connect a wallet to see its tokens."

## Decision

- The Balance card's button and, in place of the Send and Sign buttons, the forms' buttons read "Connect wallet" and open the wallet menu; the form fields stay disabled ([`DisconnectedAccount`](../../packages/web/src/pages/home/DisconnectedAccount/index.tsx)).
- The Tokens and Recent transactions cards say what they will list, such as "Connect a wallet to see up to 5 of its tokens and the amount of each."
- The rest as in 0015.

## Rejected

- One Connect card, with the other cards showing only their titles: a visitor no longer sees what each card does.
- Viewing any address without connecting: a new feature, left for later.

## Consequences

- The disconnected page shows four Connect buttons: the header's and the dashboard's three.
