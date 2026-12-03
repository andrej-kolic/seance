# The test wallet signs with a new key made for each test

- Status: accepted
- Date: 2026-12-03

## Context

Unit and E2E tests connect a fake Wallet Standard wallet (`packages/core/src/wallet/fake-wallet.ts`) instead of Phantom. Until signing, it needed only an address: `FAKE_ACCOUNT`, `9WzD…AWWM`, whose private key we don't hold. Signing a message ([#19](https://github.com/andrej-kolic/seance/issues/19)), and later sending SOL, needs a signature that checks out against the account's address, so the fake wallet must hold the key behind its address. E2E passes the wallet to `page.addInitScript`, which sends only the function's source to the page: the key reaches it as plain numbers, and the page can't import Kit.

## Decision

- Each test makes a new Ed25519 key with a helper that returns its secret bytes, public key and address. E2E makes it in Node and passes the bytes to `page.addInitScript`; unit tests make it in the test.
- The fake wallet imports the bytes with `crypto.subtle` and signs with them. Chromium offers `crypto.subtle` only in a secure context, which `localhost` is.
- No key is committed. `FAKE_ACCOUNT` is removed: tests read the address from the helper's result, and the mock's balances and transactions are keyed by it.
- This follows Solana's own [`@solana/test-wallet`](https://github.com/solana-foundation/solana-web3.js/tree/main/packages/test-wallet), which makes a new key in Node by default and whose E2E tests read the signer's address; the Solana Foundation template's mock wallet (`kit/nextjs/tests/mock-wallet.ts`) also makes a new key each run.

## Rejected

- A fixed key committed to the repo, with its address as `FAKE_ACCOUNT`: the Ethereum habit ([wallet-mock](https://github.com/johanneskares/wallet-mock) commits Hardhat's well-known key), found in no Solana project. Anyone can sign as that address, and it reads as a committed private key.
- `@solana/test-wallet` itself: it is private to its repository and not published to npm.
- A fake signature of fixed bytes: only the "does not match" case could be tested.

## Consequences

- Every test that uses the fake wallet gets its address from the helper, so tests and mock data can't share a constant address.
- Sending SOL (plan step 5.4) can sign transactions with the same key.
- A test page served from a non-secure origin (a plain-HTTP address other than `localhost`) can't sign.
