# Add a feature to `@repo/core`

[`packages/core`](../../packages/core) holds the logic every client shares: API functions, models, queries and mutations, stores and the mocked API. Pages and React hooks stay in [`packages/web`](../../packages/web). [T0019-shared-core-package](decisions/T0019-shared-core-package.md). The todo feature is the example below; copy its files for a new one.

## What may go in `core`

| Allowed                                                              | Not allowed                                                                       | Caught by         |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ----------------- |
| `fetch`, `Request`, `Response`, Zod, Zustand, `@tanstack/query-core` | `window`, `document`, `process`, `fs`, React                                      | `pnpm check:type` |
| Config passed in: base URL, storage                                  | `self`, `caches`, `postMessage`, `indexedDB`                                      | `pnpm lint`       |
| Plain functions on read-only models                                  | `import.meta.env`, classes, exported DTO types, `Date`, `Map` or `Set` in a model | review            |

## Add an API resource

1. **DTO schema** in `src/<feature>/dto.ts`: the API's JSON as a Zod object, no `.transform`, plus request-body schemas picked from it. Example: `todos/dto.ts`.

2. **Model** in `src/<feature>/<name>.ts`: a Zod schema ending in `.readonly()`, its type, a `to…()` function from the DTO, and plain functions that return a changed copy. Example: `todos/todo.ts`.

   A model holds only plain data: primitives, `bigint` included, and plain objects and arrays of them. No `Date`, `Map`, `Set`, class instance or function field. A time is milliseconds since 1970: `z.number()`, filled by `Date.parse` in `to…()`. Why: [T0038-core-models-hold-plain-data](decisions/T0038-core-models-hold-plain-data.md).

   ```
   { id: "1", title: "Buy milk", is_done: true, created_at: "2026-11-20T10:00:00.000Z" }
   → { id: "1", title: "Buy milk", done: true, createdAt: 1795168800000 }
   ```

3. **API functions** in `src/<feature>/api.ts`: one per endpoint, base URL first, each response parsed with the DTO schema and turned into the model. Example: `todos/api.ts`.

4. **Export** the functions and the model type from [`src/index.ts`](../../packages/core/src/index.ts), never the DTO.

5. **Mocked API** in `src/<feature>/mocks.ts`: handlers for the endpoints, storing records in an `@msw/data` collection made from the DTO schema. Reply 400 to a body the schema rejects, 404 to an unknown id. Example: `todos/mocks.ts`. Add them to `createHandlers(baseUrl)` in [`mocks/handlers.ts`](../../packages/core/src/mocks/handlers.ts). The E2E tests use the same handlers, so also reset the new records in `network` in [`fixtures/app-target.ts`](../../packages/e2e/fixtures/app-target.ts).

6. **Unit tests** in `src/<feature>/__test__/`, against `createServer('http://localhost/api')` from `mocks/node`, resetting the mock's data before each test. Example: `todos/__test__/api.test.ts`.

   ```bash
   pnpm --filter @repo/core test
   ```

## Add a store

Make it with `createStore` from `zustand/vanilla`, taking a function that returns its storage, typed `() => StateStorage` (Zustand's type), so blocked storage doesn't stop the app. Check saved values with a Zod schema in `persist`'s `merge`, so a wrong type keeps the default. Example: [`settings/store.ts`](../../packages/core/src/settings/store.ts). The app creates it once with its storage, as [`packages/web/src/stores/settings.ts`](../../packages/web/src/stores/settings.ts) does with `localStorage`.

## Add queries and mutations

Queries and mutations are plain objects, each checked with `satisfies` against its `@tanstack/query-core` type, so every client caches the same data and refetches it after the same changes. [T0037-query-definitions-in-core](decisions/T0037-query-definitions-in-core.md).

1. **Queries** in `src/<feature>/queries.ts`: the feature's query keys, each with the base URL in it (`['todos', baseUrl]`), and one function per query that takes the base URL and returns `{ queryKey, queryFn } satisfies QueryExecuteOptions<Data>`. The `queryFn` loads the API functions with `import('./api')`, never an import at the top of the file: a web route file imports the query at startup, and a static import would bring in the API and Zod. Example: `todos/queries.ts`.

2. **Mutations** in `src/<feature>/mutations.ts`: one function per change that takes the base URL and returns `{ mutationFn, onSuccess } satisfies MutationOptions<Data, Error, Variables>`. `onSuccess` returns `client.invalidateQueries(..., { throwOnError: true })`, with `client` from its fourth argument, so the change resolves once the refetched data has arrived and rejects when the refetch fails. It imports `./api` at the top of the file, so a client imports mutations only from code that loads after startup, such as a web page component. Example: `todos/mutations.ts`.

3. **Export** them from [`src/index.ts`](../../packages/core/src/index.ts).

4. **Unit tests** against a new `QueryClient` per test with `retry: false`, keeping the query active with a `QueryObserver` as a page does. Example: `todos/__test__/queries.test.ts`.

A client in Node, such as a CLI or an MCP server, sets `gcTime` in its `QueryClient`: without `window`, query-core keeps unused entries forever. A server for several users makes one `QueryClient` per user.

## Log from `core`

Log with a logger from `@repo/commons`, never `console`, one per file, named `core:<feature>:<file>`: `getLogger('core:<feature>:<file>').debug('saving', id)` prints `[debug] [core:<feature>:<file>] saving 42`; in Chrome, tick "Verbose" in the console's level filter to see `debug` lines. Example: `todos/api.ts`. Why: [T0039-logger-in-commons](decisions/T0039-logger-in-commons.md).

The web app sets levels in code, in `DEV_LEVELS` of [`app/logging.ts`](../../packages/web/src/app/logging.ts): every logger logs `debug` in dev and `warn` in production. To trace a flow on any build without a code change, run this in the browser console and reload; the longest matching name wins:

```js
localStorage.logLevels = 'core:<feature>=debug,core=info';
```

## Use it in the web app

1. Pass `apiBaseUrl` from `packages/web/src/config/api.ts` to every API function, query and mutation.
2. In the page's route loader (`routes/<page>.tsx`), fill the cache with `context.queryClient.query({ ...todoQueries.list(apiBaseUrl), staleTime: 'static' })`, as `routes/todos.tsx` does.
3. In a component in `packages/web/src/features/<feature>/components/`, read the data with `useSuspenseQuery(todoQueries.list(apiBaseUrl))`, as `TodoList/index.tsx` does, and change it with `useMutation(todoMutations.add(apiBaseUrl))`, as `TodoList/hooks.ts` does. The page in `packages/web/src/pages/<page>/` renders that component. Adding the page itself: [routing.md](routing.md). [T0026-server-state-with-tanstack-query](decisions/T0026-server-state-with-tanstack-query.md), [T0037-query-definitions-in-core](decisions/T0037-query-definitions-in-core.md)
