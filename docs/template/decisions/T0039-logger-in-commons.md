# A logger of our own in `@repo/commons`, with named loggers and levels

- Status: accepted
- Date: 2026-12-08

## Context

`core` and the clients logged with plain `console`, so tracing one flow needed a code change (issue #282). A logger `core` uses must run in every client: web, React Native, a CLI and a stdio MCP server, where a line on stdout breaks the protocol.

## Decision

- [`commons/src/logger.ts`](../../../packages/commons/src/logger.ts), with no dependency: named loggers, one per file (`core:todos:api`), levels `debug` to `silent`, the longest matching name prefix sets the level.
- Each client calls `configureLogging` at its entry point with levels from its own source, as one string (`core:todos=debug,core=info`): web sets dev levels in code (`DEV_LEVELS`) and reads `localStorage.logLevels` over them in every build, a CLI or MCP server a `LOG_LEVELS` env variable. Until then, loggers log `warn` and up.
- `consoleAppender` looks up the `console` method on every call, so Sentry's breadcrumbs record each message. Each level uses its own method, `debug` included, so the browser console's level filter works on them; Chrome shows `debug` only with "Verbose" ticked.
- `commons` gets `core`'s platform limits: tsconfig `lib` and `types`, and the lint ban on worker globals.
- The commons source map lists `logger.ts` in `ignoreList`, so Chrome links each message to the caller's line. Rspack dev sets it again with `SourceMapDevToolPlugin`, since Rspack drops it.

## Rejected

- `debug`, LogTape, `loglevel`: a dependency for about 100 lines of code.
- The logger in `core`: tooling may not depend on `core` ([T0025-package-dependency-rules](T0025-package-dependency-rules.md)).
- A stderr appender in `commons`: Node-only; a CLI or MCP server writes its own.
- MCP log notifications: deprecated in the MCP spec of 2026-07-28 ([logging](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/logging)).
- `configureLogging` on `window`: lost on reload, so it can't trace page start.
- Bound `console` methods: one bound before Sentry loads bypasses Sentry.
- Vite's `server.sourcemapIgnoreList`: Vite 8.4 writes an empty `ignoreList` beside it, and Chrome reads the empty one.

## Consequences

- Any build, production included, can trace a flow after setting `localStorage.logLevels` and reloading.
- esbuild's dev server links messages to the logger's line ([evanw/esbuild#3185](https://github.com/evanw/esbuild/issues/3185)). Firefox and Safari are untested.
- How to log: [core.md](../core.md#log-from-core).
