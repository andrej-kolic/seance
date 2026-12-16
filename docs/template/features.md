# Features

What the starter does for you, grouped by job. The README's [Why this starter](../../README.md#why-this-starter) picks the highlights.

## Build the app

- **Type-safe React** with React 19 and TypeScript 7 in strict mode
- **Type-safe routing** with TanStack Router: file-based routes, checked links, each page loads on demand: [guide](routing.md)
- **Server data** with TanStack Query: route loaders fill its cache, pages refetch only what a change touched: [guide](core.md#use-it-in-the-web-app)
- **Styling** with Tailwind CSS v4 and shadcn/ui components, dark and light themes: [guide](styling.md)
- **State management** with Zustand
- **Validation** with Zod: API replies at runtime, env values when the build starts: [guide](env.md)
- **Mocked API** with MSW, so the app runs without a backend: [guide](env.md#the-mocked-api)
- **Logging** with named loggers and levels, set per name prefix; turn on debug logs in any build from localStorage: [T0039-logger-in-commons](decisions/T0039-logger-in-commons.md)

## Share code across bundlers and clients

- **One app, three bundlers**: Vite, Rspack and esbuild, each with a dev and a preview server: [T0006-bundler-independent-app](decisions/T0006-bundler-independent-app.md)
- **Shared business logic** in `@repo/core`, reusable by mobile, CLI or MCP clients: [guide](core.md)
- **Component library** with Storybook, published to GitHub Pages
- **Monorepo** with pnpm and Turborepo: cached tasks, most packages used straight from source

## Work with coding agents

- **Browser checks** with `pnpm browser`: agents read and check the running app, local or deployed, signed in or not, with or without MCP: [guide](browser-validation.md)
- **Design checks**: a component compared with its design spec: [guide](design-spec-validation.md)
- **Browser capture**: network logs, traces and Web Vitals, recorded clicks turned into a Playwright test, secrets removed: [README](../../packages/browser-capture/README.md)
- **Shared agent setup** with rulesync: one source of rules, skills and commands for Claude Code and Cursor

## Test it

- **Unit testing** with Vitest and Testing Library
- **End-to-end testing** with Playwright, on every bundler's production build: [guide](e2e.md)
- **Bundle size limits** with size-limit, per bundler: [guide](bundle-size.md)
- **Checks never call a real service**: every check build takes its placeholder addresses from one file, and `pnpm test` fails when one is missing: [T0040-check-builds-load-env-profile](decisions/T0040-check-builds-load-env-profile.md)
- **Performance budget**: a weekly check fails when the home page loads slower than 2.5 s on any bundler
- **CI on every pull request** with GitHub Actions: lint, types, tests, builds and dev servers on every bundler

## Ship and monitor it

- **Deploy to AWS or Netlify**, from GitHub or your machine; AWS set up as code; deploys sign in with GitHub OIDC, not stored AWS keys: [guide](deploy.md)
- **Safe deploys** on AWS: tabs opened before a deploy keep working, and no visitor gets a stale site
- **Error monitoring** with Sentry: readable stack traces, private source maps, no visitor IP addresses: [guide](error-reporting.md)
- **Performance monitoring** with Sentry: Web Vitals grouped by route
- **Opt-in features**: Sentry error reporting and an MSW mocked API, with zero bundle cost until configured: [guide](build-profiles.md)

## Keep the repo healthy

- **Linting and formatting** with oxlint and oxfmt, run before each commit; commit messages checked with commitlint
- **Unused code detection** with Knip: files, dependencies and exports
- **Dependency updates** with Dependabot: weekly, exact versions, one version of each dependency across packages: [guide](dependency-updates.md)
- **Vulnerable dependencies blocked** on pull requests, before they reach main: [guide](dependency-updates.md#block-prs-that-add-a-vulnerable-package)
- **Workflow security checks** with zizmor: unsafe GitHub Actions patterns fail CI: [T0030-zizmor-checks-workflows-in-verify-code](decisions/T0030-zizmor-checks-workflows-in-verify-code.md)
- **Documented decisions**: how-to guides and [decision records](decisions/) on why the repo works this way
