# Comment lines wrap at 80, checked by lint and wrapped by hand

- Status: accepted
- Date: 2026-11-29

## Context

oxfmt wraps code at 80 characters (`printWidth` in `.oxfmtrc.jsonc`) but never breaks a comment, and neither does Prettier. Comments grew to any width: 388 comment lines were over 80, some over 150 (issue #238). oxlint has no line-length rule, on purpose ([oxc #479](https://github.com/oxc-project/oxc/issues/479)).

## Decision

- `pnpm lint` fails a comment line over 80 characters. The rule is `@stylistic/max-len` from `@stylistic/eslint-plugin`, loaded through `jsPlugins` in `packages/oxlint-config/base.ts`, with `code: 1000` so only comments are checked.
- It checks whole-line comments, JSDoc tags included. It skips a comment after code, a line with a URL, and `oxlint-disable` / `oxlint-enable` lines, which can't always fit.
- Comments are wrapped by hand, changing line breaks only.
- `packages/dev-tools` and `packages/client-types` got an oxlint config, so the check covers them too.

## Rejected

- 100 for comments, as xterm.js does: code wraps at 80, so comments would run past the code beside them. Moving both to 100 reformats the whole repo.
- oxfmt's `jsdoc` option: it wraps only `/** */` comments and also rewrites them, capitalizing text and adding blank lines.
- `eslint-plugin-comment-length`: it missed `@param` lines, and its `--fix` merged a URL line into the one above and turned `/* */` into `/** */`.
- `eslint-js/max-len` from `oxlint-plugin-eslint`: it flags the same lines, but ESLint no longer maintains its copy of the rule; oxc and xterm.js use `@stylistic`.
- A root lint task for `knip.ts`, `scripts/` and `packages/oxlint-config`: 12 lines, wrapped once by hand, don't need it.

## Consequences

- A long comment fails lint and the pre-commit hook until someone wraps it; no tool does it for them.
- Files outside a package with an `oxlint.config.ts` (the config files at the repo root, `scripts/`, `packages/oxlint-config`) aren't checked, even at pre-commit.
- `@stylistic/eslint-plugin` is a new dependency of `@repo/oxlint-config`, loaded by its full path from `require.resolve` so the editor finds it ([`packages/oxlint-config/README.md`](../../../packages/oxlint-config/README.md#editor)).
- How the rule is used: [`packages/oxlint-config/README.md`](../../../packages/oxlint-config/README.md#comment-line-length).
