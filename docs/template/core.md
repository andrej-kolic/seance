# Add a feature to `@repo/core`

[`packages/core`](../../packages/core) holds the logic every client shares: API functions, models, stores and the mocked API. Pages and React hooks stay in [`packages/web`](../../packages/web). [T0019-shared-core-package](decisions/T0019-shared-core-package.md). The starter's todo feature, linked below, is the example for a REST API; copy its files for a new one. Séance's [`wallet`](../../packages/core/src/wallet) feature calls the Solana JSON-RPC through `@solana/kit` instead, so it has no DTO file and one mock handler for every method at each network's RPC address. Its rules are plain functions on Kit's types, such as [`transfer.ts`](../../packages/core/src/wallet/transfer.ts), which checks a transfer as a real network would and returns the reason for a refusal; each client words that reason itself. It returns Kit's types: the balance as `Lamports`, which the page formats with Kit's `lamportsToSol`, and recent transactions as Kit's rows, whose `blockTime` and `err` the page turns into a date and a failed mark. The page loads both itself, since only the connected wallet knows the address.

## What may go in `core`

| Allowed                                      | Not allowed                                    | Caught by         |
| -------------------------------------------- | ---------------------------------------------- | ----------------- |
| `fetch`, `Request`, `Response`, Zod, Zustand | `window`, `document`, `process`, `fs`, React   | `pnpm check:type` |
| Config passed in: base URL, storage          | `self`, `caches`, `postMessage`, `indexedDB`   | `pnpm lint`       |
| Plain functions on read-only models          | `import.meta.env`, classes, exported DTO types | review            |

## Add an API resource

1. **DTO schema** in `src/<feature>/dto.ts`: the API's JSON as a Zod object, no `.transform`, plus request-body schemas picked from it. Example: [`todos/dto.ts`](https://github.com/andrej-kolic/turborepo-react-starter/blob/c2e907a872cc383449cddbc6d38c755079a521ac/packages/core/src/todos/dto.ts).

2. **Model** in `src/<feature>/<name>.ts`: a Zod schema ending in `.readonly()`, its type, a `to…()` function from the DTO, and plain functions that return a changed copy. Dates use `z.coerce.date()`. Example: [`todos/todo.ts`](https://github.com/andrej-kolic/turborepo-react-starter/blob/c2e907a872cc383449cddbc6d38c755079a521ac/packages/core/src/todos/todo.ts).

   ```
   { id: "1", title: "Buy milk", is_done: true, created_at: "2026-11-20T10:00:00.000Z" }
   → { id: "1", title: "Buy milk", done: true, createdAt: Date }
   ```

3. **API functions** in `src/<feature>/api.ts`: one per endpoint, base URL first, each response parsed with the DTO schema and turned into the model. Example: [`todos/api.ts`](https://github.com/andrej-kolic/turborepo-react-starter/blob/c2e907a872cc383449cddbc6d38c755079a521ac/packages/core/src/todos/api.ts).

4. **Export** the functions and the model type from [`src/index.ts`](../../packages/core/src/index.ts), never the DTO.

5. **Mocked API** in `src/<feature>/mocks.ts`: handlers for the endpoints. To store records, add `@msw/data` to `packages/core/package.json` and keep them in a collection made from the DTO schema. Reply 400 to a body the schema rejects, 404 to an unknown id. Example: [`todos/mocks.ts`](https://github.com/andrej-kolic/turborepo-react-starter/blob/c2e907a872cc383449cddbc6d38c755079a521ac/packages/core/src/todos/mocks.ts). Add them to `createHandlers` in [`mocks/handlers.ts`](../../packages/core/src/mocks/handlers.ts), with the feature's address in its `MockUrls`. The E2E tests use the same handlers, so also reset the new records in `network` in [`fixtures/app-target.ts`](../../packages/e2e/fixtures/app-target.ts).

6. **Unit tests** in `src/<feature>/__test__/`, against `createServer` from `mocks/node`, given the feature's absolute address in `MockUrls`, resetting the mock's data before each test. Example: [`todos/__test__/api.test.ts`](https://github.com/andrej-kolic/turborepo-react-starter/blob/c2e907a872cc383449cddbc6d38c755079a521ac/packages/core/src/todos/__test__/api.test.ts).

   ```bash
   pnpm --filter @repo/core test
   ```

## Add a store

Make it with `createStore` from `zustand/vanilla`, taking its storage as an argument, typed as Zustand's `StateStorage`. Check saved values with a Zod schema in `persist`'s `merge`, so a wrong type keeps the default. Example: [`settings/store.ts`](../../packages/core/src/settings/store.ts). The app creates it once with its storage, as [`packages/web/src/stores/settings.ts`](../../packages/web/src/stores/settings.ts) does with `localStorage`.

## Use it in the web app

1. Pass the API's address, set in `packages/web/src/config/`, to every API function. The wallet passes the selected network's RPC address from [`config/rpc.ts`](../../packages/web/src/config/rpc.ts), which its wallet client carries.
2. Server data goes through TanStack Query. Put the feature's query options in `features/<feature>/queries.ts`, as [`features/todos/queries.ts`](https://github.com/andrej-kolic/turborepo-react-starter/blob/c2e907a872cc383449cddbc6d38c755079a521ac/packages/web/src/features/todos/queries.ts) does. Its `queryFn` loads `core` with `import('@repo/core')`, never an import at the top of the file. The route file imports these options and is in the main bundle, which every visitor downloads before any page shows; `import()` puts `core` and Zod in a separate file, downloaded only when the page opens.
3. In the page's route loader (`routes/<page>.tsx`), fill the cache with `context.queryClient.query({ ...options, staleTime: 'static' })`, as [`routes/todos.tsx`](https://github.com/andrej-kolic/turborepo-react-starter/blob/c2e907a872cc383449cddbc6d38c755079a521ac/packages/web/src/routes/todos.tsx) does.
4. In the page component, in `packages/web/src/features/<feature>/`, read the data with `useSuspenseQuery(options)` and change it with `useMutation`, whose `onSuccess` returns `queryClient.invalidateQueries(..., { throwOnError: true })`, as [`hooks/use-todo-mutations.ts`](https://github.com/andrej-kolic/turborepo-react-starter/blob/c2e907a872cc383449cddbc6d38c755079a521ac/packages/web/src/features/todos/hooks/use-todo-mutations.ts) does. Import from `@repo/core` normally there. Adding the page itself: [routing.md](routing.md). [T0026-server-state-with-tanstack-query](decisions/T0026-server-state-with-tanstack-query.md)
