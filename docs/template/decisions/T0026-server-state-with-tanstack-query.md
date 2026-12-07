# Server data goes through TanStack Query, loaded in route loaders

- Status: superseded by [T0037-query-definitions-in-core](T0037-query-definitions-in-core.md)
- Date: 2026-11-30

## Context

After each change, the todo page called `router.invalidate()`, which reran every loader on the page; nothing was cached (issue #159). A real app needs a cache, per-query refetching and shared loading and error state, without losing the router's load-before-render.

## Decision

- `@repo/web` uses `@tanstack/react-query`. `createAppRouter` puts one `QueryClient` in the router context and wraps the app in `QueryClientProvider`, as the [TanStack Router guide](https://tanstack.com/router/latest/docs/framework/react/guide/external-data-loading) does.
- Each feature's query options are in `features/<feature>/queries.ts`, and their `queryFn` loads `@repo/core` with `import()`.
- A route loader fills the cache with `queryClient.query({ ...options, staleTime: 'static' })`; the page reads it with `useSuspenseQuery`. A change is a `useMutation` whose `onSuccess` returns `invalidateQueries(…, { throwOnError: true })`, so only the touched query refetches, and a failed change or refetch shows the error screen.
- Query's defaults stay: a loader's `query()` doesn't retry, so a failed first load shows the error screen at once.
- `RouteError` resets Query's error boundary when it shows; "Try again" still calls `router.invalidate()`.

## Rejected

- Keeping `router.invalidate()` after each change: it reruns every loader on the page and caches nothing.
- Query options in `@repo/core`: they are React-side code, and [T0019-shared-core-package](T0019-shared-core-package.md) keeps React out of `core` until a second React client exists.
- `ensureQueryData` in loaders: deprecated in Query 5.108, and it fails `typescript/no-deprecated`.

## Consequences

- Every page loads about 12 kB more JavaScript.
- A new data feature adds a `queries.ts`; its page reads data with `useSuspenseQuery`, not `route.useLoaderData()`. How: [core.md](../core.md#use-it-in-the-web-app).
- Unit tests get a new `QueryClient` per test with `retry: false` (`renderAt`).
- The Query devtools are not included.
