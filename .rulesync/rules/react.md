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

- Put code in the closest folder shared by everything that uses it: the
  component's folder, then the feature's, then `src/`.
- A feature's components go in its `components/` folder.

## Components

- Named exports only; no default exports.
- Props type directly above the component.
- `ref` as a prop (React 19), not `forwardRef`; `use(MyContext)`, not `useContext`.
- A component holds JSX and trivial hook calls: built-in hooks (`useState`,
  `useTransition`) and existing ones (`useSuspenseQuery(todosQueryOptions)`, a
  store selector). Non-trivial hook logic goes in a hook.
- One exported component per file. A small sub-component only it uses may stay
  in the file; a bigger one gets its own file, flat in the component's folder
  (`ErrorDemos/RouteErrorButton.tsx` next to `ErrorDemos/index.tsx`), never in
  a component folder inside another.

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
