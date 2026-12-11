# `@repo/oxlint-config`

Shared [oxlint](https://oxc.rs/docs/guide/usage/linter.html) configs. Each package's `oxlint.config.ts` exports one of them:

- `@repo/oxlint-config/base`: TypeScript packages without React.
- `@repo/oxlint-config/react`: React packages.
- `@repo/oxlint-config/cli`: Node CLI packages in plain JS: `base` with console output allowed and `turbo/no-undeclared-env-vars` off, for env vars read at run time rather than build time.

Every rule is `error` or `off`, never `warn`: [T0043-lint-rules-are-errors-or-off](../../docs/template/decisions/T0043-lint-rules-are-errors-or-off.md).

`base` turns on 16 rules from typescript-eslint's `strict` and `stylistic` sets, not all of them; `prefer-nullish-coalescing` skips strings: [T0044-strict-typescript-setup](../../docs/template/decisions/T0044-strict-typescript-setup.md).

Type-aware rules run through the `--type-aware` flag in each package's `lint` script: oxlint rejects the `typeAware` option in a package config when it runs from the repo root, as lint-staged does. The editor gets them from `"oxc.typeAware": true` in `.vscode/settings.json` and `seance.code-workspace`.

## Repo rules

`repo-plugin.ts` holds rules no published plugin has, loaded as `repo/<rule>`; `pnpm --filter @repo/oxlint-config test` runs them against valid and invalid code.

- `repo/no-readonly-type-literal` fails `type X = Readonly<{ … }>`, also with `Partial` or `Required` on either side; `Readonly<Named>` and `Readonly<Record<…>>` pass: [T0045-interface-for-object-types](../../docs/template/decisions/T0045-interface-for-object-types.md). An intersection such as `Readonly<Named & { … }>` or `Named & Readonly<{ … }>` fails only when every part is a `{ … }` or an interface or class in the same file, so `Readonly<Imported & { … }>` and `Readonly<Record<…> & { … }>` pass: an interface can't extend a union or a type parameter, and the rule sees only declarations in the same file.

## Editor

The oxc extension lints only open files, through a language server that finds a `jsPlugins` entry from the repo root, not from the config's package. pnpm installs the plugins only in the packages that depend on them, so a plugin given by name fails in the editor with `Cannot find module '@stylistic/eslint-plugin'`, while `pnpm lint` passes. Each config gives its plugins as full paths instead, from `require.resolve('<plugin>')`. A plugin added to a package's own config needs the same.

## Comment line length

Every config fails a comment line longer than 80 characters, the same width oxfmt wraps code at. The rule is `@stylistic/max-len` from `@stylistic/eslint-plugin`, because oxlint has no line-length rule of its own.

- It checks whole-line comments: `//` lines, every line of a `/* */` or `/** */` block, JSDoc tags such as `@param`, and a one-line `{/* */}` in JSX. In a JSX comment over several lines, only the lines between the first and last are checked.
- It skips a comment after code on the same line (`code; // why`), a line with a URL, and a line that starts with an `oxlint-disable` or `oxlint-enable` directive. Code lines are checked only at 1000 characters (`code: 1000`), a trailing comment included.
- It only checks packages that have an `oxlint.config.ts`. The config files at the repo root (such as `knip.ts` and `lint-staged.config.js`), the root `scripts/` folder and folders in `ignorePatterns` (`turbo/`) have none, so wrap their comments without a check.

No tool wraps comments, so wrap a long one by hand at 80 and keep its words: oxfmt and Prettier never break a comment.

[T0024-comment-lines-wrap-at-80](../../docs/template/decisions/T0024-comment-lines-wrap-at-80.md)
