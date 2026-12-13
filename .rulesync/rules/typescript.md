---
root: false
targets:
  - cursor
  - claudecode
description: TypeScript conventions. Auto-attaches to .ts and .tsx files.
globs:
  - '**/*.ts'
  - '**/*.tsx'
cursor:
  alwaysApply: false
---

# TypeScript

- Infer types — annotate only what TS cannot infer.
- `interface` for object shapes, read-only ones too (`interface X { readonly a: A }`, not `Readonly<{ … }>`), and `interface B extends A` over `type B = A & { … }`; `type` for everything else (unions, tuples, functions, mapped types). A shape that must pass as `Record<string, unknown>` stays a type alias: disable `typescript/consistent-type-definitions` (or `repo/no-readonly-type-literal`) with `-- passed as Record<string, unknown>`. Why: [T0045-interface-for-object-types](../../docs/template/decisions/T0045-interface-for-object-types.md).
- `as const` over enums.
- Derive a union type from its `as const` constant (`keyof typeof RANKS`, `(typeof LEVELS)[number]`), never list the names twice; `satisfies Record<T, …>` only when `T` comes from elsewhere.
- `satisfies` over `as` when narrowing config or literal objects — keeps the type narrow without widening.
- Avoid non-null assertions (`!`). Where one can't be avoided, put `// oxlint-disable-next-line typescript/no-non-null-assertion -- <why it can't be null>` above it.
- Treat data from outside the program (`JSON.parse(…)`, `await response.json()`, `localStorage`) as `unknown`: narrow it with checks or parse it with a zod schema, never cast it with `as X`.
- Leave return types inferred. To describe the fields of a returned object, put a `/** */` comment on each field inside `return { … }`; callers see it on hover. Name the return type only in two cases:
  - Callers must write it themselves, such as for a prop that receives the returned value.
  - A `switch` maps every member of a union to a value. With `: string | null` written, a member the `switch` misses fails `check:type` ("Function lacks ending return statement"); inferred, the type quietly becomes `string | null | undefined`.
- Mark params and data structures `readonly` when mutation is not intended.

```typescript
// ✅
const Status = { Active: 'active', Inactive: 'inactive' } as const;
const RANKS = { debug: 0, info: 1 } as const;
type Level = keyof typeof RANKS;

interface Config {
  timeout: number;
  retries: number;
}
const defaults = { timeout: 5000, retries: 3 } satisfies Config;

// ❌
enum Status {
  Active,
  Inactive,
}
const defaults = { timeout: 5000, retries: 3 } as Config;
type Level = 'debug' | 'info';
const RANKS: Record<Level, number> = { debug: 0, info: 1 };
```
