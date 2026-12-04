# Packages depend on each other only through declared dependencies and exports

- Status: accepted
- Date: 2026-11-30

## Context

`@repo/dev-tools` read `@repo/web`'s files by path (`packages/web/.env*`, `public/mockServiceWorker.js`, the page list) without declaring web as a dependency (issue #241):

- Turbo caches a package's tasks by that package's own files and its declared dependencies. Editing one of web's files left dev-tools' cached tests green, unless a hand-kept `$TURBO_ROOT$/packages/web/...` input list in `packages/dev-tools/turbo.json` happened to name it.
- Moving a file in web broke dev-tools, and nothing but the failing check pointed there.
- Declaring the dependency would not help: tooling would then sit above the product it serves.

## Decision

- A package uses another package only through a dependency declared in its `package.json` and that package's `exports`. It never reads another package's files by path, and no `turbo.json` lists another package's files as task inputs.
- Dependencies point one way, down these layers:
  1. apps (`apps/*`) and the E2E tests (`@repo/e2e`)
  2. product: `@repo/web`, `@repo/ui`, `@repo/core`
  3. shared: `@repo/commons`, `@repo/client-types`
  4. config: `@repo/typescript-config`, `@repo/oxlint-config`
- Tooling (`@repo/dev-tools`, `@repo/browser-tools`, `@repo/browser-capture`) uses only shared packages, config and other tooling. Apps and E2E tests may use it.
- When tooling needs facts about a product package, the app that depends on both passes them: as arguments, or as a module named on the command line that tooling imports as the app would (`dev-tools-check-page-split dist @repo/web/tooling`).
- A product package exports such facts as plain data, with paths relative to its own folder ([`packages/web/src/tooling.ts`](../../../packages/web/src/tooling.ts)). The consumer turns them into full paths with `packageDir()` from `@repo/dev-tools/config/package-dir`.

## Rejected

- Web depending on dev-tools to share the facts: web would run tooling code, and every dev-tools change would rerun web's tasks.
- dev-tools declaring `@repo/web`: tooling would sit above the product, and every web change would rerun dev-tools' tests.
- Keeping the path reads with a hand-kept list of inputs in `turbo.json`: the list went stale without any check failing.

## Consequences

- Editing a product package's file reruns the cached tasks of that package and of every package that declares it, and nothing else.
- A fact the tooling needs is one more export in the product package and one more argument in each app's script.
- Tests of a product package's own files run in that package, in Node (`*.node.test.ts`), not in dev-tools.
- Nothing enforces these rules yet. Issue #243 adds `turbo boundaries`, which will fail an undeclared import and tooling using a product package; the rest of the layer order is checked only in review.
