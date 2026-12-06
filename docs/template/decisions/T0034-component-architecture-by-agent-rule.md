# Where React code goes is an agent rule, not lint

- Status: accepted
- Date: 2026-12-05

## Context

The template needs one architecture for React code, whoever writes it: what a component holds, where hooks, effects and domain logic go, and where a feature's components live. It can be held in place by lint rules (`react/no-multi-comp`, `max-lines`, `max-lines-per-function`, imports restricted per folder) or by an agent rule.

## Decision

- [`.rulesync/rules/react.md`](../../../.rulesync/rules/react.md) says where React code goes: a component holds JSX and trivial hook calls; a feature's components sit in its `components/` folder; code sits as close as possible to where it's relevant (colocation): a component's own logic in its folder, a feature's in the feature's folder, shared code higher up; a component with its own files gets a folder, and component folders can nest; an effect only syncs with something outside React.
- [`AGENTS.md`](../../../AGENTS.md) says that logic every client shares goes in `@repo/core`. It is not in the React rule: a client may have no React, and every agent loads `AGENTS.md` at session start, before it opens a file.
- The template's demos follow it, so an agent copying them copies the rule.
- No lint rule checks component size or where a component or hook goes. The only folder check stays the one from [T0023-feature-folders-in-web](T0023-feature-folders-in-web.md): a feature may not import another feature, and shared code may not import a feature.

## Rejected

- `react/no-multi-comp`: Airbnb, Kent C. Dodds and Shopify turn it off; eslint-plugin-react's recommended set, eslint-config-next and the Vercel style guide don't set it. React's docs keep a private component in the same file, and oxlint counts every function component as stateless, so `ignoreStateless` turns the rule off for them.
- `max-lines` and `max-lines-per-function`: off in Airbnb and Shopify; Kent C. Dodds sets 2500 lines per file and no function limit. No source gave the 150, and a line count doesn't say where logic belongs.
- Import rules (`no-restricted-imports` per folder, or eslint-plugin-boundaries through oxlint's `jsPlugins`, both tested on oxlint 1.95): which packages a component may not import depends on the project's SDKs, and the template has none. A repo made from it can add them in its own config.

## Consequences

- Nothing fails a check when code breaks the rule; review catches it.
- Claude Code and Cursor load the React rule only once a `.ts` or `.tsx` file is opened.
- The demos moved: components into `components/`, hooks out of `TodosPage` and `DynamicList`, and the hooks only `TodosPage` and `Scroller` use from their feature's `hooks/` into those components' folders.
