# Query keys, queries and mutations live in `@repo/core`

- Status: accepted, supersedes [T0026-server-state-with-tanstack-query](T0026-server-state-with-tanstack-query.md)
- Date: 2026-12-07

## Context

T0026 kept query options in `@repo/web`, as React-side code (issue #290). TanStack Query's engine, `@tanstack/query-core`, has no React, and a query or mutation is a plain object. Kept in web, every later client (a mobile app, a CLI, an MCP server) would repeat each query key and each refetch after a change.

## Decision

- Each feature's query keys, queries and mutations are in `packages/core/src/<feature>/queries.ts` and `mutations.ts`, as plain objects checked with `satisfies` against `@tanstack/query-core`'s `QueryExecuteOptions` and `MutationOptions`, built from the base URL: `todoQueries.list(baseUrl)`, `todoMutations.add(baseUrl)`. Each client passes them to its own `QueryClient`: `useSuspenseQuery`, `useMutation` in React; `client.query`, `MutationObserver` elsewhere.
- A mutation's `onSuccess` refetches the queries it changes through the `client` in its context argument and returns that promise with `throwOnError: true`, so the change resolves once the new data has arrived.
- A query's `queryFn` loads the API functions with `import()`, so a route file that imports it at startup doesn't bring in the API and Zod. Web imports them from `@repo/core`; the bundler leaves the rest of `core` out of the startup scripts.
- `@tanstack/query-core` and `@tanstack/react-query` are catalog entries: react-query depends on query-core at its own exact version.

Everything else stays as in T0026.

## Rejected

- React Query's `queryOptions()` in `core`: it is React's own, and the maintainer keeps it per framework ([discussion #9258](https://github.com/TanStack/query/discussions/9258)). A framework-free one is [PR #10973](https://github.com/TanStack/query/pull/10973), unmerged as of this date.
- [TanStack DB](https://tanstack.com/db/latest/docs/overview): its live queries and transactions fit queries built from other data and multi-step changes, but it is a release candidate (`1.0.0-rc.1.7`), adds about 85 kB gzip over query-core, and changes every feature to collections.
- A shared React hooks package: a CLI or an MCP server can't use hooks.
- A separate `@repo/core/queries` entry point for route files: the plain `@repo/core` import already keeps Zod out of the startup scripts in all three bundlers.

## Consequences

- A client gets caching, the refetch after each change and its error handling from `core`; web's `TodosPage/hooks.ts` only calls `useMutation`.
- `core` depends on `@tanstack/query-core`, for its types.
- A client in Node, such as a CLI or an MCP server, sets `gcTime` in its `QueryClient`: without `window`, query-core keeps unused entries forever. A server for several users makes one `QueryClient` per user.
- Startup JavaScript grew by at most 0.24 kB, in web-esbuild, and shrank in web-vite and web-rspack (`pnpm check:size`).
- How to add a query or a mutation: [core.md](../core.md#add-queries-and-mutations).
