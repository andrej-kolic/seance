# Two more tsconfig checks, 16 typescript-eslint rules, return types inferred

- Status: accepted
- Date: 2026-12-11

## Context

`strict`, `noUncheckedIndexedAccess` and the `no-unsafe-*` lint rules were already on. Several stricter compiler options and lint rules found no problems in the code, so turning them on cost nothing; others would have meant hundreds of style-only fixes. Nothing said whether exported functions declare their return types, and a JSDoc that lists the fields a function returns falls out of date when a field is added.

## Decision

- `@repo/typescript-config/base.json` adds `noImplicitOverride` and `erasableSyntaxOnly`. Every app tsconfig extends a shared config.
- `@repo/oxlint-config/base` adds 16 rules from typescript-eslint's `strict` and `stylistic` sets as errors: the 14 that found nothing, such as `no-explicit-any` and `ban-ts-comment`, plus `no-non-null-assertion` and `prefer-nullish-coalescing`. The rest of the two sets stays off.
- `prefer-nullish-coalescing` skips strings, because `Number(process.env.CHROME_DEBUG_PORT || 9222)` must treat an empty variable as unset; `??` would give `Number('')`, port 0.
- Return types stay inferred. To describe the fields of a returned object, each field gets a `/** */` comment inside `return { … }`, which callers see on hover. A named return type is written only when callers must write the type themselves, or when a `switch` maps every member of a union to a value: written, a missed member fails `check:type`; inferred, the type quietly gains `undefined`.

## Rejected

- `exactOptionalPropertyTypes` and `noPropertyAccessFromIndexSignature`: 251 errors, mostly style; they suit published libraries.
- `noImplicitReturns`: it flags a function that returns a value on only some paths, such as one that ends in `process.exit()`, which lint already allows.
- `noUnusedLocals` and `noUnusedParameters`: lint's `no-unused-vars` already fails on them.
- `no-unnecessary-condition`: oxlint still marks it as in development.
- `strict-boolean-expressions`: 168 hits, and its docs call it a style choice.
- Required return types (`explicit-function-return-type`, `explicit-module-boundary-types`): 109 and 41 hits. Field comments give callers the same hover text without a type that repeats the code.
- Type tests and ts-reset: `no-unsafe-*` already fails on the `any` that `JSON.parse` and `response.json()` return, and Vitest's `expectTypeOf` needs no setup when a repo made from the template wants type tests.

## Consequences

- Enums, runtime namespaces and constructor parameter properties fail `check:type`; use `as const` objects instead of enums.
- A `!` needs `// oxlint-disable-next-line typescript/no-non-null-assertion -- <reason>` above it.
- `||` on a string still falls back on `''`. On any other value that can be `null` or `undefined`, `||` fails lint; use `??`.
