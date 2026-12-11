---
root: false
targets:
  - cursor
  - claudecode
description: React component, hook and file-placement conventions. Auto-attaches to .ts and .tsx files.
globs:
  - '**/*.ts'
  - '**/*.tsx'
cursor:
  alwaysApply: false
---

# React

## Where code goes

- Place code as close as possible to where it's relevant (colocation):
  - code about one component: its folder (`<Component>/hooks/use-<name>.ts`)
  - a page, and code only it uses: its folder (`pages/<page>/index.tsx`)
  - code about a feature, even if one component uses it: the feature
    (`features/<feature>/`)
  - a library set up for the app, which features share: `src/lib/`
    (`lib/auth/`)
  - logic every client shares, a feature's queries and mutations included:
    `@repo/core` (`src/<feature>/queries.ts`)
  - app-wide code: `src/` (`stores/settings.ts`)
  - generic web components with no business logic: `@repo/ui` (`Card`)
- A feature's components go in its `components/` folder.
- A page renders features' components; a feature has no pages.
- Pages don't import each other; a feature imports no page and no other
  feature. The page passes one feature's component to another as a prop.

## Components

- Named exports only; no default exports.
- Props interface directly above the component.
- `ref` as a prop (React 19), not `forwardRef`; `use(MyContext)`, not `useContext`.
- A component holds JSX and trivial hook calls: built-in hooks (`useState`,
  `useTransition`) and existing ones (`useSuspenseQuery(<feature>Queries.<query>(apiBaseUrl))`, a
  store selector). Non-trivial hook logic goes in a hook.
- One exported component per file.
- A component with its own files (styles, tests, hooks, sub-components) gets a
  folder: `<Component>/index.tsx`.
- Component folders can nest.

## Hooks

- Keep hooks single-purpose: if the name needs "and", split it.
- `useActionState` for form/async state instead of `useState` + a handler.

## Effects

- Write an effect only to sync with something outside React
  (https://react.dev/learn/you-might-not-need-an-effect); derive values instead
  of syncing state. A non-trivial effect goes in a hook.

```tsx
// ✅ Derive, don't sync
const isValid = email.length > 0 && email.includes('@');

// ❌ Redundant state sync
const [isValid, setIsValid] = useState(false);
useEffect(() => setIsValid(email.includes('@')), [email]);
```
