# One folder per feature in `packages/web/src/features/`, demos included

- Status: accepted; shared folder list superseded by [T0041-library-setup-in-lib](T0041-library-setup-in-lib.md), which adds `lib/`; page location, route-file rule and lint rule superseded by [T0042-pages-built-from-feature-parts](T0042-pages-built-from-feature-parts.md)
- Date: 2026-11-28

## Context

Demo code (showcase pages, error demos, the todo example) was spread across `packages/web/src/components/`, `hooks/`, `routes/` and the app entry files, next to real code (issue #237):

- A fork couldn't tell which files to delete.
- Nothing stopped real code from importing a demo.
- The starter is meant for large projects, which need a home for each feature that doesn't depend on the router's folder rules.

## Decision

- Each feature has one folder, `packages/web/src/features/<name>/`, holding its page component and everything only it uses. The demos are two features: `features/showcase/` and `features/todos/`.
- Shared code stays outside `features/`, in folders named as in [bulletproof-react](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md): `app/` (the router, the optional features, the env-guard test lines), `config/` (values from the build's env), `stores/` (app-wide stores), `components/`, `hooks/`, `utils/` and `error-reporting/`. Besides these folders, `features/`, `routes/` and `assets/`, the root of `src/` keeps only the package entry `index.tsx`, the generated route tree, `env.d.ts` and `styles.css`.
- Route files in `routes/` only wire a page up: the address, the loader, and the page component imported from its feature.
- `pnpm lint` fails when shared code imports a feature, or one feature imports another. The rule is oxlint's `no-restricted-imports`, with one override per folder in `features/`, created from the folder names.
- A line outside the feature folders that a demo needs is marked `// demo:`.

## Rejected

- Demo components in `routes/showcase/-components/` (the router skips folders starting with `-`): it holds only demos and gives a real feature's non-page code no home.
- [Feature-Sliced Design](https://feature-sliced.design/docs/get-started/overview): every file goes in one of six fixed folders (app, pages, widgets, features, entities, shared), so the todo example alone would be split across four of them, and it needs its own lint plugin.
- The `import/no-restricted-paths` rule [bulletproof-react](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md) uses: oxlint 1.93 doesn't have it.

## Consequences

- Removing a feature means deleting its folder and its route files, then deleting its `demo:` lines and running the checks until they pass.
- The lint rule matches import text, not the file an import resolves to. A feature folder name that also appears in another import path, such as a package named `todos`, is reported too.
- A page used by more than one feature has no obvious home yet; it goes in `routes/`.
- Routes stay in `src/routes/`, the route generator's default, not in `app/routes/` as in bulletproof-react.
- The lint override for shared code lists its folders by name (`packages/web/oxlint.config.ts`): a new shared folder must be added there, or its files may import a feature.
