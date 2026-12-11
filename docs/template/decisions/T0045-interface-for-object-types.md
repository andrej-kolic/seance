# Object types are interfaces, not type aliases

- Status: accepted
- Date: 2026-12-11

## Context

`typescript/consistent-type-definitions` required `type` for object types, based only on the [Total TypeScript article](https://www.totaltypescript.com/type-vs-interface-which-should-you-use). Global type files and the TanStack Router `Register` augmentation still needed `interface`, so the rule had a `**/*.d.ts` override and a disable comment.

## Decision

- `consistent-type-definitions` is `['error', 'interface']`, the rule's default, with no overrides.
- A type that adds fields to another is `interface B extends A`, not `type B = A & { … }`.
- `type` stays for what an interface can't express: unions, tuples, functions, mapped types.
- A read-only object type is `interface X { readonly a: A }`, not `type X = Readonly<{ a: A }>`, also with `Partial` or `Required` on either side. `consistent-type-definitions` misses these, so `repo/no-readonly-type-literal` in `packages/oxlint-config/repo-plugin.ts` fails it.
- It fails `Readonly<Named & { … }>` and `Named & Readonly<{ … }>` only for an interface or class `Named` in the same file: an interface can't extend a union or type parameter (TS2312), and the rule can't see what an import is. `Readonly<A & B>` without a `{ … }` passes: it adds no fields.

## Rejected

- Keeping `type`: the [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#differences-between-type-aliases-and-interfaces), typescript-eslint, Oxlint, Biome and the [Google style guide](https://google.github.io/styleguide/tsguide.html#prefer-interfaces-over-type-literal-aliases) all default to `interface`. The [TypeScript performance wiki](https://github.com/microsoft/TypeScript/wiki/Performance) prefers `extends` over `&`, because `extends` reports conflicting fields where `&` gives `never`.
- Turning the rule off, as Turborepo and Next.js do: repos made from the template would inherit a mix of both forms.
- `type X = Readonly<{ … }>` for read-only shapes: the same mix of forms, and rare (55 against about 17,600 interfaces with `readonly` fields in 18 large repos, VS Code, TypeScript and Effect among them). typescript-eslint declined a rule to choose between the two: [#6004](https://github.com/typescript-eslint/typescript-eslint/issues/6004).
- eslint-plugin-functional's `readonly-type` to fail it: type-aware, which oxlint's JS plugins don't run, and a dependency for one check.
- Failing `Readonly<Imported & { … }>` too: an imported union would need a disable comment. typescript-eslint's and oxlint's `consistent-type-definitions` skip intersections; eslint-plugin-etc's [`prefer-interface`](https://github.com/cartant/eslint-plugin-etc/blob/main/source/rules/prefer-interface.ts) reports one only after the type checker rules out a union.

## Consequences

- An interface that types inferred in other files refer to must be exported, or `check:type` fails with TS4023 (`RouterContext` in `packages/web/src/routes/__root.tsx`).
- A repo made from the template gets a lint error for each `type X = { … }` in its own code once it syncs `packages/oxlint-config/base.ts`; `oxlint --fix` converts them.
- `repo/no-readonly-type-literal` has no autofix, and passes an intersection with any part that isn't a `{ … }` or a same-file interface or class, such as `Readonly<Imported & { … }>`, `Readonly<NS.Named & { … }>` or `Readonly<Omit<A, 'b'> & { … }>`.
- An interface has no implicit index signature, so it doesn't pass where `Record<string, unknown>` is expected; a type alias does.
