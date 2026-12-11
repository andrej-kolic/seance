# Every lint rule is `error` or `off`, never `warn`

- Status: accepted
- Date: 2026-12-10

## Context

The `suspicious` category, `no-unused-vars`, `no-console` and `consistent-type-definitions` were warnings. No lint run used `--deny-warnings` or `--max-warnings`, so a warning never failed CI or the pre-commit hook: `main` carried 30 of them, 6 of them `// demo:` lines in each app's `index.tsx` that showed what a warning looks like.

## Decision

- Every rule in `@repo/oxlint-config` is `error` or `off`; `warn` is not used.
- Three `suspicious` rules that mostly flagged correct code are off: `no-underscore-dangle` (the `_` prefix for unused names), `typescript/consistent-return` (a function that ends in `process.exit()`) and `unicorn/consistent-function-scoping` (handlers that capture nothing).
- The `// demo:` lines that showed lint warnings are gone.

## Rejected

- Keeping `warn` and adding `--deny-warnings` to every lint run: warnings then block like errors, so the two levels differ only in how they read.
- `--max-warnings <current count>` as a ratchet: it lets known problems stay, and each fixed warning needs the count lowered by hand.

## Consequences

- A rule that flags anything fails `pnpm lint`, CI and the pre-commit hook. A rule that flags correct code is turned off, or disabled on that line with the reason.
- Turning a new rule on means fixing every hit first.
