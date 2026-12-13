# Wallet sends are core mutations that take the Kit client

- Status: accepted
- Date: 2026-12-07

## Context

[T0037-query-definitions-in-core](../template/decisions/T0037-query-definitions-in-core.md) puts each feature's queries and mutations in `@repo/core`, built from the API's base URL, with a mutation that refetches on `onSuccess`. That fits a REST API, which needs only an address. A wallet send also needs a signer, and each client signs its own way: web through the browser wallet (`packages/web/src/lib/wallet/client.ts`), a CLI with a stored key, a mobile app through a phone wallet.

## Decision

- `transferMutations.sendSol(client, owner)` and `transferMutations.sendToken(client, owner, holding)` in `packages/core/src/transfer/mutations.ts` take the Kit client that signs and sends, typed in core as `SendClient`: Kit's `ClientWithPayer` and `ClientWithTransactionSending`, with the client's `network` and `rpcUrl`. Web passes its wallet client; core never imports web's `WalletClient` type.
- They refetch on `onSettled`, not `onSuccess`: a send that timed out may still have landed, so the balances and transactions reload after a failure too.
- They reload without T0037's `throwOnError: true`: a send the network confirmed stays a success when a reload after it fails.
- Each client adds its own display settings to core's queries where it calls them, such as web's `placeholderData: keepPreviousData` on the fee queries: TanStack Query keeps those in `QueryObserverOptions`, apart from the query itself.

Everything else is as in T0037.

## Rejected

- Core holds only the refetch after a send, and web keeps `useMutation` with `sendTransaction`: every client would repeat the send and its error handling.
- A send function passed in instead of the client: the Kit client already is the object that carries the RPC and the signer, and a token send needs the payer to build its instructions.

## Consequences

- A later send, such as a swap, is a `transferMutations` entry taking the same `SendClient`.
- A client without Kit's plugin client builds an object with `payer` and `sendTransaction` to use them.
- Core's mutation tests stub `sendTransaction`: confirming a send needs the RPC's WebSocket, which the mocked RPC doesn't serve.
