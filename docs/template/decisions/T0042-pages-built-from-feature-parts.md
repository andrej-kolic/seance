# Pages in `packages/web/src/pages/`, built from feature parts

- Status: accepted, supersedes the page location, the route-file rule and the lint rule of [T0023-feature-folders-in-web](T0023-feature-folders-in-web.md)
- Date: 2026-12-10

## Context

A page lived in its feature's folder, so a page that shows two features had to import another feature, which lint bans (#303). The lint rule matched import text with a regex per folder: page names such as `settings` are also shared file names (`stores/settings`), and the narrower match pages needed missed `'../../pages/todos'`.

## Decision

- Each page is a folder, `packages/web/src/pages/<page>/`, with a flat name (`showcase-errors/`). It renders the parts features export and holds the parts and tests only it uses; a feature has no pages.
- A route file imports only its page.
- `pnpm lint` fails when a route file imports a feature, shared code imports a feature or a page, a feature imports another feature or a page, or a page imports another page. The rule is `boundaries/dependencies` from [eslint-plugin-boundaries](https://www.jsboundaries.dev/docs/guides/oxlint-integration/), loaded through oxlint's `jsPlugins`, with `eslint-import-resolver-typescript`: [`packages/web/oxlint.config.ts`](../../../packages/web/oxlint.config.ts).
- The rest as in T0023.

## Rejected

- Nested page folders (`pages/showcase/errors/`): they read as parts of the showcase page.
- `no-restricted-imports` with a regex per folder: it checks the import's text, so a page subfolder named like another page needs one rule per folder depth.
- `import/no-restricted-paths` from `eslint-plugin-import`: no report of it running under oxlint's `jsPlugins`.

## Consequences

- Every folder in `src/` other than `routes/`, `pages/` and `features/` is shared code; there is no list of shared folders to keep.
- Lint checks the file an import resolves to, so a package named like a feature is no longer reported, and an import it can't resolve is skipped.
- Web has two more dev dependencies, and oxlint's JS plugins are still alpha. [`packages/web/test/oxlint-config.node.test.ts`](../../../packages/web/test/oxlint-config.node.test.ts) checks each ban.
