# The wallet feature

Séance's [`wallet`](../packages/core/src/wallet) feature in `@repo/core` calls the Solana JSON-RPC through `@solana/kit`, not a REST API like the template's todo example in [core.md](template/core.md). [0003-wallet-kit-and-wallet-standard](decisions/0003-wallet-kit-and-wallet-standard.md).

## How it differs from core.md

- It has no DTO file, and one mock handler for every method at each network's RPC address.
- Its rules are plain functions on Kit's types, such as [`sol-transfer.ts`](../packages/core/src/wallet/sol-transfer.ts), which checks a transfer as a real network would and returns the reason for a refusal; each client words that reason itself.
- It returns Kit's types: the balance as `Lamports`, which the page formats with Kit's `lamportsToSol`, recent transactions as Kit's rows, whose `blockTime` and `err` the page turns into a date and a failed mark, and tokens as Kit's rows, whose mint and `uiAmountString` the page shows. The page fetches the balance, transactions and tokens, because only the connected wallet knows the account's address.
- The page passes the selected network's RPC address from [`config/rpc.ts`](../packages/web/src/config/rpc.ts), which its wallet client carries. A new feature passes its API's address, set in `packages/web/src/config/`.
- A new feature's mock handlers go in `createHandlers` in [`mocks/handlers.ts`](../packages/core/src/mocks/handlers.ts), with the feature's address in its `MockUrls`; unit tests give `createServer` the feature's absolute address there. To store records, add `@msw/data` to `packages/core/package.json`: seance's core doesn't have it.

## Test it

Unit tests, E2E tests and local dev run against a mocked Solana RPC, [`mocks/handlers.ts`](../packages/core/src/mocks/handlers.ts), which keeps balances in a fake ledger, [`fake-ledger.ts`](../packages/core/src/wallet/fake-ledger.ts). Local dev uses it when `packages/web/.env` sets a network's RPC address to `mock`.

In the mocked RPC, every account holds 1.5 SOL on every network until a test sets another balance with `resetBalances`, below. Like a real network, the mocked RPC refuses three kinds of send:

- a send the sender can't pay for;
- a send that would leave an account with more than 0 but less than 0.00089088 SOL, the least a real network lets an account hold;
- the same signed send a second time.

- `resetBalances({ [address]: lamports })`, from `@repo/core/mocks/handlers`, gives one another balance, and `resetBalances({}, { testnet: { [address]: lamports } })` gives it one on that network only, as [`tests/wallet.spec.ts`](../packages/e2e/tests/wallet.spec.ts) does.
- Every account also has three sample transactions, and `resetTransactions` gives one others the same way.
- Every account also holds two sample tokens: 12.5 devnet USDC and 0.25 of a token with 9 decimals. `resetTokens` gives one others the same way, and `resetTokens({ [address]: [] })` leaves it with none.
- `network.use(failRpcMethod(url, method))` fails one RPC method, `{ once: true }` only its first request. To change another address's replies, use `RPC_URLS` from `packages/e2e/lib/rpc-urls.ts` in place of [e2e.md](template/e2e.md#add-a-test)'s `API_URL`:

  ```ts
  network.use(
    http.get(
      `${RPC_URLS.devnet}/some-path`,
      () => new HttpResponse(null, { status: 500 }),
    ),
  );
  ```

- A test that connects a wallet adds the fake one first, with `addFakeWallet()` from [`pages/wallet.page.ts`](../packages/e2e/pages/wallet.page.ts). It signs with a new key each test and returns it: key mock data by its `address`. [0006-test-wallet-signs-with-a-new-key-per-test](decisions/0006-test-wallet-signs-with-a-new-key-per-test.md).

The wallet functions return Kit's replies unchecked, so a field the real RPC renames passes these tests and breaks only the page.

## Get a test token on devnet

To see the token list with a real wallet, get devnet USDC from Circle's faucet at <https://faucet.circle.com>: pick USDC and Solana Devnet, then paste the wallet's address. The page lists it under the mint `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU`. Wallets show it as "Unknown token" because the mint has no name or logo on devnet.
