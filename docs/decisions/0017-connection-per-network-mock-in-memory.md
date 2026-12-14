# Core takes one connection per network, and the in-app mock answers in memory

- Status: accepted
- Date: 2026-12-14

## Context

`"mock"` started MSW in the page. Kit keeps the `WebSocket` it finds when it loads, and on the Vite dev server it loads before MSW, so a mocked send stayed on "Sending…". MSW's maintainers call import order a prerequisite, so no MSW fix is coming. Mainnet couldn't be `"mock"`.

## Decision

- Core's RPC functions take a `SolanaConnection` ([`solana/connection.ts`](../../packages/core/src/solana/connection.ts)) in place of an RPC address; [`config/rpc.ts`](../../packages/web/src/config/rpc.ts) builds one per network.
- `"mock"` gets `mockConnection` ([`mocks/connection.ts`](../../packages/core/src/mocks/connection.ts)), which answers from the tests' method tables in memory. The page runs no MSW; unit and E2E tests keep it, because they intercept outside the page and so test the real HTTP transport.
- `APP_REACT_RPC_URL_MAINNET` accepts `"mock"`, and `packages/web/.env` sets it. This replaces the line in [0010-mainnet-rpc-via-seance-api-and-publicnode](0010-mainnet-rpc-via-seance-api-and-publicnode.md) that `.env.development` sets no mainnet; the rest of that record stands.

## Rejected

- Start MSW before Kit loads: the next static import of Kit breaks it again.
- Patch Kit: the same trap for the next library, and a patch to carry on every update.
- MSW for HTTP only: two mock paths, and MSW still downloads before every page.
- A local validator or Surfpool: the development site is static and has no process to run one.

## Consequences

- The Network tab shows none of the mock's traffic.
- The wallet client takes the connection through `extendClient`, an undocumented use of Kit's API, checked on Kit 8.6.
- An API mocked only with MSW answers in tests, not in the page.
