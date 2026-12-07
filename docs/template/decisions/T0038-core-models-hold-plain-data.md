# Core models hold only plain data; times are milliseconds

- Status: accepted
- Date: 2026-12-07

## Context

The todo model's `createdAt` was a `Date`, read with `z.coerce.date()` (issue #292). TanStack Query keeps the unchanged parts of a reloaded result only when they are plain objects, arrays or `===`-equal primitives ([`replaceEqualDeep`](https://github.com/TanStack/query/blob/b76051ab6375cda69c97be5651f04d88c93145ee/packages/query-core/src/utils.ts#L392-L439)). A `Date` with the same time is a new object, so every reload returned a new list with every row new, and each component that reads it rendered again with nothing changed.

[Query's docs](https://tanstack.com/query/latest/docs/framework/react/guides/render-optimizations), its [dev error](https://github.com/TanStack/query/blob/b76051ab6375cda69c97be5651f04d88c93145ee/packages/query-core/src/utils.ts#L546-L569) and the [Redux style guide](https://redux.js.org/style-guide) all ask for JSON-serializable data; Apollo ([`Scalar`](https://apollographql.com/docs/react/data/custom-scalars)) and tRPC ([`superjson`](https://trpc.io/docs/v11/data-transformers)) keep `Date`s only through a conversion layer every client sets up.

What each kind of value does (query-core 5.108.4):

| Value in a model                           | When a query reloads          | `JSON.stringify`                                      |
| ------------------------------------------ | ----------------------------- | ----------------------------------------------------- |
| `string`, `number`, `boolean`, `null`      | equal values kept             | unchanged                                             |
| `bigint`                                   | equal values kept             | throws                                                |
| plain object, array                        | kept when every part is equal | unchanged                                             |
| `Date`                                     | always new                    | becomes a string; reads back as a string              |
| `Map`, `Set`, `Uint8Array`, class instance | always new                    | becomes `{}`, an indexed object, or loses its methods |
| function field                             | a new closure is always new   | dropped                                               |

## Decision

- A model in `@repo/core` holds only plain data: primitives, `bigint` included, and plain objects and arrays of them, nested at any depth.
- A time is milliseconds since 1970 (`createdAt: number`), made with `Date.parse` in the `to…()` function. `Date.now()` returns this and `Intl.DateTimeFormat#format` accepts it.
- A client that saves the cache or prints models as JSON converts `bigint` there, with `dehydrate`'s `serializeData` and `hydrate`'s `deserializeData`; models keep it.

## Rejected

- Keep `Date` and set a custom `structuralSharing` that treats equal `Date`s as equal: it copies `replaceEqualDeep`, which Query is changing ([PR #10329](https://github.com/TanStack/query/pull/10329), `===` → `Object.is`), covers `Date` only, and every client has to remember to set it.
- `structuralSharing: false`: every reload re-renders every component that reads the data.
- A number in the cache and a `Date` built in `select`: `select`'s result goes through the same `replaceEqualDeep`, so its `Date`s are new on every reload ([TkDodo, data transformations](https://tkdodo.eu/blog/react-query-data-transformations)).
- Forbid `bigint` and store it as a string: Solana's Kit gives every amount as a `bigint`. An app would have to call `BigInt(x)` on every check and would lose Kit's `Lamports` type.

## Consequences

- A reload that changes nothing keeps the same todo objects, so components that read them don't render again.
- A client that shows a time formats the number itself, for example `new Intl.DateTimeFormat('en-US').format(todo.createdAt)`.
- How to write a model: [core.md](../core.md#add-an-api-resource).
