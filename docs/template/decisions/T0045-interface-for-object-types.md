# Object types are interfaces, not type aliases

- Status: accepted
- Date: 2026-12-11

## Context

`typescript/consistent-type-definitions` required `type` for object types, based only on the [Total TypeScript article](https://www.totaltypescript.com/type-vs-interface-which-should-you-use). Global type files and the TanStack Router `Register` augmentation still needed `interface`, so the rule had a `**/*.d.ts` override and a disable comment.

## Decision

- `consistent-type-definitions` is `['error', 'interface']`, the rule's default, with no overrides.
- A type that adds fields to another is `interface B extends A`, not `type B = A & { … }`.
- `type` stays for what an interface can't express: unions, tuples, functions, mapped types.

## Rejected

- Keeping `type`: the [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#differences-between-type-aliases-and-interfaces), typescript-eslint, Oxlint, Biome and the [Google style guide](https://google.github.io/styleguide/tsguide.html#prefer-interfaces-over-type-literal-aliases) all default to `interface`. The [TypeScript performance wiki](https://github.com/microsoft/TypeScript/wiki/Performance) prefers `extends` over `&`, because `extends` reports conflicting fields where `&` gives `never`.
- Turning the rule off, as Turborepo and Next.js do: repos made from the template would inherit a mix of both forms.

## Consequences

- An interface that types inferred in other files refer to must be exported, or `check:type` fails with TS4023 (`RouterContext` in `packages/web/src/routes/__root.tsx`).
- A repo made from the template gets a lint error for each `type X = { … }` in its own code once it syncs `packages/oxlint-config/base.ts`; `oxlint --fix` converts them.
- An interface has no implicit index signature, so it doesn't pass where `Record<string, unknown>` is expected; a type alias does.
