# The wallet feature

Séance's [`wallet`](../packages/core/src/wallet) feature in `@repo/core` calls the Solana JSON-RPC through `@solana/kit`, not a REST API like the template's todo example in [core.md](template/core.md). [0003-wallet-kit-and-wallet-standard](decisions/0003-wallet-kit-and-wallet-standard.md).

## How it differs from core.md

- It has no DTO file, and one mock handler for every method at each network's RPC address.
- Its rules are plain functions on Kit's types, such as [`transfer.ts`](../packages/core/src/wallet/transfer.ts), which checks a transfer as a real network would and returns the reason for a refusal; each client words that reason itself.
- It returns Kit's types: the balance as `Lamports`, which the page formats with Kit's `lamportsToSol`, and recent transactions as Kit's rows, whose `blockTime` and `err` the page turns into a date and a failed mark. The page loads both itself, since only the connected wallet knows the address.
- The page passes the selected network's RPC address from [`config/rpc.ts`](../packages/web/src/config/rpc.ts), which its wallet client carries. A new feature passes its API's address, set in `packages/web/src/config/`.
- A new feature's mock handlers go in `createHandlers` in [`mocks/handlers.ts`](../packages/core/src/mocks/handlers.ts), with the feature's address in its `MockUrls`; unit tests give `createServer` the feature's absolute address there. To store records, add `@msw/data` to `packages/core/package.json`: seance's core doesn't have it.

## Test it

Every account starts with 1.5 SOL on every network. Like a real network, the mock refuses a send the sender can't pay for, one that leaves an account with less than 0.00089088 SOL but not empty, and one sent twice.

- `resetBalances({ [address]: lamports })`, from `@repo/core/mocks/handlers`, gives one another balance, and `resetBalances({}, { testnet: { [address]: lamports } })` gives it one on that network only, as [`tests/wallet.spec.ts`](../packages/e2e/tests/wallet.spec.ts) does.
- Every account also has three sample transactions, and `resetTransactions` gives one others the same way.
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
