# The Demo wallet signs with a fixed key in the repo, on mocked networks only

- Status: accepted
- Date: 2026-12-14

## Context

Builds that mock the RPC list a "Demo wallet", so the development site works without Phantom. A saved connection must reconnect to the same address after a reload, so its key must stay the same between loads. A new key saved in `localStorage` did that, but CodeQL flags it as clear-text storage of sensitive data (`js/clear-text-storage-of-sensitive-data`, high). [0006-test-wallet-signs-with-a-new-key-per-test](0006-test-wallet-signs-with-a-new-key-per-test.md) rejects a committed key for the test wallet, because anyone can sign as its address.

## Decision

- The Demo wallet signs with `DEMO_WALLET_KEY`, a fixed Ed25519 key in [`fake-wallet.ts`](../../packages/core/src/solana/mocks/fake-wallet.ts). The page stores no key.
- It accepts only the networks the build mocks (`chains` in `installFakeWallet`), so the page never lists it beside a real RPC: with devnet mocked and mainnet real, the Connect menu lists it on devnet only. 0006's objection doesn't apply there, since a mocked network holds nothing real. Hardhat and Anvil do the same: they ship well-known keys for their local chains and warn that funds sent to them on a live network are lost.
- Tests keep 0006: a new key for each test.

## Rejected

- A new key saved in `localStorage`: CodeQL's high alert, and a secret kept in clear text.
- A non-extractable `CryptoKey` saved in IndexedDB: private and stable, but about 30 lines of storage code, and the wallet would still have to stay off real networks.
- Installing the Demo wallet only when every network the build lists is mocked: check builds list a placeholder mainnet, so the in-app-mock E2E tests would lose it.

## Consequences

- Anyone can sign as the Demo wallet's address, `4ShJ…hW98`: real SOL sent to it on any network can be taken. The page never offers it on such a network.
- Every browser shares the address; each browser's mocked RPC keeps its own balances, so they never meet.
- Switching to a network that isn't mocked disconnects the Demo wallet and forgets the saved connection.
