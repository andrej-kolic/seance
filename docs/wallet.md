# The wallet feature

Séance's wallet features in `@repo/core` call the Solana JSON-RPC through `@solana/kit`, not a REST API like the template's todo example in [core.md](template/core.md). [0003-wallet-kit-and-wallet-standard](decisions/0003-wallet-kit-and-wallet-standard.md).

## How it differs from core.md

- Its code is split by feature, as web's is: [`account/`](../packages/core/src/account) loads the balance, transactions, transfers and tokens, [`transfer/`](../packages/core/src/transfer) checks and sends SOL and tokens, and [`sign/`](../packages/core/src/sign) checks a signed message. The code they and [`nfts/`](../packages/core/src/nfts) share is in [`solana/`](../packages/core/src/solana): the networks, error helpers, `sendRpc`, which logs a failed request, the fee and rent rules, and, in [`solana/mocks/`](../packages/core/src/solana/mocks), the mocked RPC with its fake ledger and fake wallet.
- It has no DTO file. Its mock answers every method from one table: each method is an `rpcMethod` entry, its params schema and its answer, as in [`account-methods.ts`](../packages/core/src/solana/mocks/account-methods.ts). Tests answer from it with an MSW handler at each network's RPC address, and the page with an in-memory connection ([rpc.md](rpc.md#the-variables)). A feature that answers another Solana RPC method adds its own table to `RPC_METHOD_TABLE` in [`mocks/rpc-methods.ts`](../packages/core/src/mocks/rpc-methods.ts), as the NFTs' `NFT_METHODS` does.
- Its rules are plain functions on Kit's types, such as [`sol-transfer.ts`](../packages/core/src/transfer/sol-transfer.ts), which checks a transfer as a real network would and returns the reason for a refusal; each client words that reason itself.
- It turns Kit's RPC replies into its own models, so each client only renders them: a page of transactions as `TransactionPage`, each a `RecentTransaction` with its time in milliseconds since 1970 ([T0038-core-models-hold-plain-data](template/decisions/T0038-core-models-hold-plain-data.md)) and a `failed` flag; what one did to the account as a `Transfer`, sent, received or other, below; and tokens as `TokenHolding`, the tokens the list below holds first, each group sorted by mint, whose amount `tokenAmountToString` shows in whole tokens. The RPC gives tokens no names, so a `TokenHolding` carries the name, symbol and logo name from the list in [`token-info.ts`](../packages/core/src/account/token-info.ts), and the page turns the logo name into an image file of its own in [`token-logo.ts`](../packages/web/src/features/account/token-logo.ts); a token the list doesn't hold shows its shortened mint, and a token with no image shows the first letter of its symbol or mint on a grey circle ([0008-token-names-from-built-in-list-in-core](decisions/0008-token-names-from-built-in-list-in-core.md)). The dashboard's "Tokens" card shows the first 5 tokens in that order, and its "View all" link opens `/tokens`, a table of them all: the RPC returns every token in one reply, so there is nothing to page through. The balance stays Kit's `Lamports`, which the page formats with Kit's `lamportsToSol`. The page fetches the balance, transactions and tokens, because only the connected wallet knows the account's address.
- Its queries, [`account/queries.ts`](../packages/core/src/account/queries.ts) and [`transfer/queries.ts`](../packages/core/src/transfer/queries.ts), and its mutations, [`transfer/mutations.ts`](../packages/core/src/transfer/mutations.ts), take the network's `SolanaConnection` ([`solana/connection.ts`](../packages/core/src/solana/connection.ts)), not a base URL, and a send takes the Kit client that signs it ([0009-wallet-sends-take-the-kit-client](decisions/0009-wallet-sends-take-the-kit-client.md)).
- The page passes the selected network's connection from [`config/rpc.ts`](../packages/web/src/config/rpc.ts), which its wallet client carries. A new feature on the same RPC takes that connection; one with an API of its own passes that API's address, set in `packages/web/src/config/`.
- In `@repo/web`, the code every page that uses the wallet shares is a library set up for the app, in [`src/lib/wallet/`](../packages/web/src/lib/wallet) ([T0041-library-setup-in-lib](template/decisions/T0041-library-setup-in-lib.md)): the wallet client, `WalletClientProvider`, the connect and disconnect hooks, and the network store, saved in `localStorage` under `network`. The components are split into features that don't import each other: `wallet` holds the network dropdown and the header's menu, which also switches to another installed wallet and keeps the connected one if that wallet refuses, `account` the balance, tokens and recent transactions, `transfer` the SOL and token send forms under one asset picker, and `sign` the message signing. The dashboard at `/`, in [`pages/home/`](../packages/web/src/pages/home), puts them together; before a wallet connects, it shows the same sections with their fields disabled, and a "Connect wallet" button in the balance card and in place of the Send and Sign buttons, while the Tokens and Recent transactions cards say only to connect a wallet. The old `/wallet` address redirects to it ([T0042-pages-built-from-feature-parts](template/decisions/T0042-pages-built-from-feature-parts.md)). Why: [0015-dashboard-at-root-replaces-wallet-page](decisions/0015-dashboard-at-root-replaces-wallet-page.md), [0019-disconnected-dashboard-connects-from-each-form](decisions/0019-disconnected-dashboard-connects-from-each-form.md).
- A new feature's mock handlers go in `createHandlers` in [`mocks/handlers.ts`](../packages/core/src/mocks/handlers.ts), with the feature's address in its `MockUrls`; unit tests give `createServer` the feature's absolute address there. The page runs no MSW, so such a mock answers only in tests. To store records, add `@msw/data` to `packages/core/package.json`: seance's core doesn't have it.

## Transactions and transfers

The dashboard's "Recent transactions" card shows the newest 5, and its "View all" link opens `/transactions`, a table with "Load more", which adds 5 more. Both read `accountQueries.transactions`, an infinite query, so the table's first rows are already loaded. Why: [0018-transfers-from-balances-and-every-account-address](decisions/0018-transfers-from-balances-and-every-account-address.md).

- **A page asks every address the account uses.** A token transfer names the recipient's token account, not its wallet, so `getSignaturesForAddress` on the wallet misses every token it received. A page asks the wallet and each of its token accounts, the `source` of each `TokenHolding`, merges them newest first, and keeps one `before` cursor per address (`TransactionCursor`). With 2 tokens, a page costs 3 `getSignaturesForAddress` requests and 5 `getTransaction`. A token account the user has since closed isn't asked, so its transfers don't show. The tokens come from the `tokens` query's cache, reloaded first when it was invalidated, as after a send, so a failed tokens load fails the transactions too. Public devnet may refuse a page's requests with HTTP 429; the page then retries as a row does, below.
- **A row's details are their own query.** `accountQueries.transfer` loads one transaction with `getTransaction` (`jsonParsed`, `maxSupportedTransactionVersion: 0`) and never reloads it, since a finished transaction never changes; without that, a window focus would reload every loaded row. A send reloads the list, not the rows. Public devnet refuses more than about 10 `getTransaction` requests at once with HTTP 429, so a refused row retries after 1, 2, then 4 seconds; any other error shows at once.
- **Direction and amount come from balances.** [`transfer.ts`](../packages/core/src/account/transfer.ts) compares the account's balances before and after, as Solana's [exchange guide](https://solana.com/docs/defi/exchange) does for deposits: one token gained or lost is a token transfer, else a SOL change is a SOL transfer, without the fee, and anything else, such as a swap, is `other`, with the net SOL change, fee included. The counterparty is the account whose balance of the same asset moved the most the other way.

## The recipient check

Before a send, both forms ask the network about the recipient's address, because the network accepts sends that lose the SOL or the tokens:

- **Not a wallet**, such as a token's mint, a token account or a program: the form refuses the send. Solana's [address guide](https://solana.com/docs/payments/send-payments/verify-address) says SOL is safe only in a wallet. This also refuses a smart wallet that a program owns.
- **Never used**, with no SOL and no transactions: the form warns that the address may be mistyped, and Send stays disabled until the user ticks "I checked the address".
- **The check fails**: Send stays disabled. A request refused with HTTP 429 retries after 1, 2, then 4 seconds.

## Token accounts

A wallet holds each token in its own token account, at an address computed from the wallet's address and the token. The wallet owns that account: only the wallet's key can move the tokens. A sender types only the recipient's wallet address. If the recipient has no token account for the token, the send creates one. The created account belongs to the recipient, not the sender: only the recipient's wallet can move its tokens. The sender pays its deposit, 0.00203928 SOL on mainnet, and only the recipient can get it back, by closing the account.

## Test it

Unit tests, E2E tests and local dev run against a mocked Solana RPC, which keeps balances in a fake ledger, [`fake-ledger.ts`](../packages/core/src/solana/mocks/fake-ledger.ts). Tests answer through MSW, [`mocks/handlers.ts`](../packages/core/src/mocks/handlers.ts); local dev answers in memory, [`mocks/connection.ts`](../packages/core/src/mocks/connection.ts), when `packages/web/.env` sets a network's RPC address to `mock`.

In the mocked RPC, every account holds 1.5 SOL on every network until a test sets another balance with `resetBalances`, below. Like a real network, the mocked RPC refuses three kinds of send:

- a send the sender can't pay for;
- a send that would leave an account with more than 0 but less than 0.00089088 SOL, the least a real network lets an account hold;
- the same signed send a second time.

The mocked RPC creates token accounts and charges their deposit as a real network does. It finds a token account by its address only after it has seen that account: after a send created it, or after the page listed its owner's tokens. Before that, `getAccountInfo` on the address returns a wallet with 1.5 SOL, as for any address without a balance of its own, so the send forms don't refuse it.

- `resetBalances({ [address]: lamports })`, from `@repo/core/mocks/handlers`, gives one another balance, and `resetBalances({}, { testnet: { [address]: lamports } })` gives it one on that network only, as [`tests/dashboard.spec.ts`](../packages/e2e/tests/dashboard.spec.ts) does.
- Every account also has three sample transactions: 0.5 SOL received, a failed send of 0.1 SOL and 12.5 USDC received. `resetTransactions` gives one others the same way, each with an optional `transfer`: its direction, amount, counterparty and, for a token, its mint and decimals. `getTransaction` answers for each, and, like a real RPC, a token received is listed only under the recipient's token account.
- Every account also holds two sample tokens: 12.5 devnet USDC and 0.25 of a token with 9 decimals. `resetTokens` gives one others the same way, and `resetTokens({ [address]: [] })` leaves it with none, so a token send to it creates its token account.
- The mock inside the app, which `pnpm dev:app` and a mocked deploy run, gives every account bigger samples, so the dashboard's cards fill past 5 rows and `/transactions` shows "Load more": 8 transactions, the 3 above and 5 older ones, and 7 tokens, the 2 above and 5 the app doesn't know. Tests keep the smaller ones, whose rows they count; `turnOnDemoSamples` in [`fake-ledger.ts`](../packages/core/src/solana/mocks/fake-ledger.ts) switches them.
- An address with no SOL and no transactions, `resetBalances({ [address]: 0n })` with `resetTransactions({ [address]: [] })`, makes the SOL and token send forms warn that the address may be mistyped, and keep Send disabled until the user ticks "I checked the address".
- `tokenAccountAddress(owner, mint)` returns the address of `owner`'s token account for `mint`, such as to paste a token account as the recipient.
- `network.use(failRpcMethod(url, method))` fails one RPC method, `{ once: true }` only its first request. To change another address's replies, use `RPC_URLS` from `packages/e2e/lib/rpc-urls.ts` in place of [e2e.md](template/e2e.md#add-a-test)'s `API_URL`:

  ```ts
  network.use(
    http.get(
      `${RPC_URLS.devnet}/some-path`,
      () => new HttpResponse(null, { status: 500 }),
    ),
  );
  ```

- A test that connects a wallet adds the fake one first, with `addFakeWallet()` from [`pages/dashboard.page.ts`](../packages/e2e/pages/dashboard.page.ts). It signs with a new key each test and returns it: key mock data by its `address`. [0006-test-wallet-signs-with-a-new-key-per-test](decisions/0006-test-wallet-signs-with-a-new-key-per-test.md).

The wallet functions read Kit's replies unchecked, so a field the real RPC renames passes these tests and breaks `getTokenHoldings`, `getTransactionPage` or `getTransfer` on a real network, for every client.

## Get devnet or testnet SOL

The public devnet and testnet RPC servers refuse `requestAirdrop` (HTTP 410), so the page doesn't airdrop SOL. On devnet and testnet it shows a "Get <network> SOL" link instead, such as "Get devnet SOL", which opens <https://faucet.solana.com> with the address and network filled in; click "Confirm Airdrop" there. The faucet reads these from the link (`walletAddress`, `cluster`) without documenting them, so if they stop working, paste the address by hand.

The faucet sends SOL on the real network, so a build that mocks the RPC, such as the development site, shows the link but its balance doesn't change.

## Get a test token on devnet

To see the token list with a real wallet, get devnet USDC from Circle's faucet at <https://faucet.circle.com>: pick USDC and Solana Devnet, then paste the wallet's address. Its mint is `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU`. The mint has no name or logo on devnet, so some wallets, such as Phantom, show it as "Unknown Token"; the page shows it as USD Coin from its built-in list.
