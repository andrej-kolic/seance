# A library set up for the app goes in `src/lib/`

- Status: accepted, supersedes the shared folder list of [T0023-feature-folders-in-web](T0023-feature-folders-in-web.md)
- Date: 2026-12-09

## Context

A feature may not import another feature ([T0023-feature-folders-in-web](T0023-feature-folders-in-web.md)). Code that sets up a library for the app and that several features use, such as a sign-in client with its provider and hooks, then has no home of its own: its store goes in `stores/`, its hooks in `hooks/` and its components in `components/` (#301).

## Decision

- `packages/web/src/lib/` holds libraries set up for the app, as bulletproof-react's `lib/` does: "reusable libraries preconfigured for the application" ([project structure](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md)). Its [`lib/auth.tsx`](https://github.com/alan2207/bulletproof-react/blob/master/apps/react-vite/src/lib/auth.tsx) sets up `react-query-auth` and holds every auth hook features use. A small setup is one file, a larger one a folder (`lib/auth/`). Features and routes import it; it may not import a feature.
- Other shared code stays in the folder for its kind: `stores/settings.ts` is a store, so it stays.
- `src/lib/.gitkeep` keeps the empty folder in git, so a repo made from the template has it.
- The rest as in T0023.

## Rejected

- A `lib/<topic>/` folder for any code that features share about one topic, once it has two files or more.

## Consequences

- `lib/` is one more shared folder in the lint override's hand-written list (`packages/web/oxlint.config.ts`).
