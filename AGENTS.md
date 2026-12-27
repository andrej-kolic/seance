# AGENTS.md

Canonical instructions for AI agents working in this repository.

## Product overview

Frontend-only **pnpm + Turborepo** monorepo (`seance`). The main product is `@repo/web` served by one of three bundler apps (`web-vite`, `web-rspack`, `web-esbuild`). There is no backend, database, or Docker Compose stack for local dev.

## Monorepo conventions

- Scope work with `pnpm --filter <pkg> <script>`.
- Internal packages use `@repo/` prefix and `workspace:*` in `package.json`.
- Extend `@repo/typescript-config` and `@repo/oxlint-config`.
- A package uses another only through its declared dependencies and `exports`, never by path; tooling never depends on product packages: [T0025-package-dependency-rules](docs/template/decisions/T0025-package-dependency-rules.md).
- Logic every client shares (API calls, models, validation, domain rules, stores) goes in `@repo/core`, as plain TypeScript every client can run: no UI framework, no platform API and no code tied to one client (React, the DOM, Node's `fs`). A client package (`@repo/web`, later a mobile app, CLI or MCP server) holds only its platform code and reaches the API only through `core`: [`docs/template/core.md`](docs/template/core.md).
- An external dependency used by two or more packages gets its version in the `pnpm-workspace.yaml` catalog and `catalog:` in each `package.json`. One used by a single package is pinned in that package, unless it must match a catalog entry's version (`@playwright/test` matches `playwright-core`, `turbo` matches `@turbo/gen`).
- Quality loop: `pnpm lint` · `pnpm test` · `pnpm check:type` · `pnpm check:unused` · `pnpm check:agents` · `pnpm quality-checks`
- Commit messages and PR titles: Conventional Commits, subject starts lowercase, header at most 72 characters (aim for 50). Enforced by the `commit-msg` hook and the `Verify: Commits` workflow (PRs, and pushes to `main`); rules in `commitlint.config.js`.

## Environment file

Root scripts use `dotenv-cli` and expect a repo-root `.env`. Copy from `.env.example` if missing. Important variables:

- `BUILD_ENVIRONMENT` — required (e.g. `staging`)
- `BUNDLER` — which app to run with `dev:app` / `build:app` (default in `.env.example`: `web-vite`)

## Node.js version

`.nvmrc` specifies **Node 26** (matches CI). Prefer:

```bash
nvm use 26
```

Use `node -v` to confirm before debugging version-specific issues. **pnpm** is pinned via `packageManager` in root `package.json`.

The `engines` floor in root `package.json` is lower than `.nvmrc` on purpose; raising it breaks Dependabot: [T0016-node-engines-floor](docs/template/decisions/T0016-node-engines-floor.md).

### Cursor Cloud

This VM may also expose `/exec-daemon/node` (Node 22) earlier on `PATH`. Use `nvm use 26` before debugging version-specific issues.

## `@repo/commons` build artifact

`@repo/commons` is a compiled package on purpose: apps import it from `dist/`, which is not committed. Every Turbo task (`pnpm dev:app`, `pnpm build`, `pnpm lint`, `pnpm test`) builds it first. Running an app's script without Turbo (e.g. `pnpm --filter web-vite dev`) skips that build; if it fails with `Can't resolve '@repo/commons'`, run:

```bash
pnpm --filter @repo/commons build
```

## Services (local dev)

Override the browser or E2E target URL with **`TARGET_URL`**, never `PORT`, and never put it in `.env`. Ports, URL resolution and the stale-`TARGET_URL` trap: [`docs/template/app-url.md`](docs/template/app-url.md).

Repo CLI helpers for port/URL resolution live in **`@repo/dev-tools`** (`dev-tools-app-target`). Root `/scripts` holds plain-Node workflow scripts only.

| Service                  | Start                                                                          |
| ------------------------ | ------------------------------------------------------------------------------ |
| **app** (active bundler) | `pnpm dev:app` — `BUNDLER` in `.env` (`web-vite`, `web-rspack`, `web-esbuild`) |
| ui-storybook             | `pnpm dev:ui`                                                                  |

`pnpm browser:ensure-app` prints the resolved dev URL, so agents do not need to look up ports.

To validate a production build locally, run `pnpm preview:app` (or `pnpm preview:ui` for Storybook)
and pass `--url` with the `previewUrl` from that app's `package.json` (or set `TARGET_URL`).

Avoid root `pnpm dev` unless you need all bundlers + Storybook + commons watch at once; it is heavy.

## Validation map

- While developing: browser snapshot / screenshot / validate (browser-tools)
- CI regression: the full Playwright E2E suite on every bundler's preview build in verify-build.yml (`BUNDLER` in `.env` locally)
- Multi-bundler boot: verify-dev.yml (every bundler's dev server, `@smoke` test)
- Mock inside the app: verify-mock.yml (`@in-app-mock` test, on PRs that change the mock; not required)
- Debug on failure: Playwright trace (+ optional browser-capture)

E2E runs against a **production preview** build; only the `@smoke` test also runs on the dev server, in verify-dev.yml. How to run it: [`docs/template/e2e.md`](docs/template/e2e.md), with seance's RPC variables in place of `APP_REACT_API_URL`: [`docs/rpc.md`](docs/rpc.md#e2e-commands); [T0003-e2e-on-preview-build](docs/template/decisions/T0003-e2e-on-preview-build.md).

## Common commands

See root `README.md` and `package.json` scripts. Typical loop:

- Lint: `pnpm lint`
- Test: `pnpm test` (unit only — E2E is separate)
- E2E: `pnpm e2e` for the `bare` profile, `BUILD_PROFILE=features pnpm e2e` for `features`; both build and start the preview; `APP_REACT_RPC_URL_DEVNET=mock APP_REACT_RPC_URL_TESTNET=mock APP_REACT_RPC_URL_MAINNET=mock pnpm e2e` tests the mock inside the app (profiles: [`docs/template/build-profiles.md`](docs/template/build-profiles.md))
- Build app (current `BUNDLER`): `pnpm build:app`
- Bundle size (builds first; CI runs it for all bundlers and both profiles): `pnpm check:size` for the `bare` profile, `BUILD_PROFILE=features pnpm check:size` for `features`
- Env guards (builds first; every workflow that builds through `.github/actions/build-project` runs it): `pnpm check:env-guards` for the `bare` profile, `BUILD_PROFILE=features pnpm check:env-guards` for `features`, see [`docs/template/env.md`](docs/template/env.md), and [`docs/rpc.md`](docs/rpc.md) for the mocked RPC
- Page split (builds first; takes a profile and runs where env guards run): `pnpm check:page-split` fails when a page's component is in the scripts that load before the app starts
- Format check: `pnpm check:format`
- Unused files, dependencies and exports (knip): `pnpm check:unused`
- Full quality gate: `pnpm quality-checks`; it leaves out the dependency audit (`pnpm check:audit`): [T0027-audit-outside-quality-checks](docs/template/decisions/T0027-audit-outside-quality-checks.md)
- Modern web platform guidance (run on request only, telemetry off): `pnpm modern-web-guidance legacy-scan .` · `search "<topic>"` · `retrieve <id>`

## Documentation map

`docs/template/` holds the docs of the template repo, [`andrej-kolic/turborepo-react-starter`](https://github.com/andrej-kolic/turborepo-react-starter). A repo made from it never adds its own text to these files: it syncs them from the template repo, and deletes the text about code it removed, such as the demos (`remove-demos.md`) or a bundler app. Its own docs go in the rest of `docs/`, such as `docs/<topic>.md`, `docs/decisions/` and `docs/test-ids.md`, listed in this map: [T0033-no-project-text-in-template-docs](docs/template/decisions/T0033-no-project-text-in-template-docs.md).

Decision records: a decision about the template repo goes in `docs/template/decisions/` as the next `T` number (`T0034-<slug>.md`); a repo made from it puts its own in `docs/decisions/` from `0001`. Every citation shows number and slug (`T0025-package-dependency-rules`), never the number alone. This replaces the decisions rule's record names and link format, here and in every repo made from the template: [T0031-starter-records-carry-t-prefix](docs/template/decisions/T0031-starter-records-carry-t-prefix.md).

| Doc                                                                                                | Purpose                                                                                       |
| -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| [`README.md`](README.md)                                                                           | Human-oriented package inventory and basic commands                                           |
| [`.claude/skills/x-browser-validation/SKILL.md`](.claude/skills/x-browser-validation/SKILL.md)     | Browser **verify** workflow — tier A → B → C (read before any DOM check)                      |
| [`.claude/skills/x-browser-capture/SKILL.md`](.claude/skills/x-browser-capture/SKILL.md)           | HAR, traces, Web Vitals — capture only, not routine verification                              |
| [`docs/template/routing.md`](docs/template/routing.md)                                             | Add a route: two files per page, regenerate the route tree, deep-link limits                  |
| [`docs/template/e2e.md`](docs/template/e2e.md)                                                     | Playwright E2E: run locally, other bundler, add a test; RPC variables: `docs/rpc.md`          |
| [`docs/template/bundle-size.md`](docs/template/bundle-size.md)                                     | Bundle size check: run it, block merges on it, limits, raise a limit                          |
| [`docs/template/build-profiles.md`](docs/template/build-profiles.md)                               | Build profiles `bare` / `features`: which build every check runs on                           |
| [`docs/template/browser-validation.md`](docs/template/browser-validation.md)                       | Special setups: `--attach`, remote URL, SSH tunnel, Storybook                                 |
| [`docs/template/app-url.md`](docs/template/app-url.md)                                             | URL resolution, ports, `TARGET_URL`, `dev-tools-app-target`                                   |
| [`docs/template/core.md`](docs/template/core.md)                                                   | Add a feature to `@repo/core`: what may go in it, API, model, queries, mutations, mock, store |
| [`docs/template/styling.md`](docs/template/styling.md)                                             | Style with Tailwind: add a shadcn component, theme colors and font, dark and light            |
| [`docs/template/env.md`](docs/template/env.md)                                                     | Add an `APP_REACT_*` env variable; the build validates it; RPC variables: `docs/rpc.md`       |
| [`docs/template/error-reporting.md`](docs/template/error-reporting.md)                             | Turn on Sentry error reporting: the DSN locally and in CI                                     |
| [`docs/template/deploy.md`](docs/template/deploy.md)                                               | Deploy to AWS or Netlify, from your machine or from GitHub                                    |
| [`docs/template/dependency-updates.md`](docs/template/dependency-updates.md)                       | Dependabot PRs: review them, run it now, turn on security updates                             |
| [`docs/template/component-validation-contract.md`](docs/template/component-validation-contract.md) | `data-testid` naming, scope and registry                                                      |
| [`docs/template/design-spec-validation.md`](docs/template/design-spec-validation.md)               | Agent design checks: snapshot, screenshot, `browser eval`                                     |
| [`docs/template/sync.md`](docs/template/sync.md)                                                   | Sync a repo made from the template: steps, the sync issue, the last-sync line                 |
| [`docs/template/decisions/`](docs/template/decisions/)                                             | Decision records: why the repo works this way                                                 |
| [`docs/rpc.md`](docs/rpc.md)                                                                       | Solana RPC variables, the mocked RPC, placeholder addresses, E2E commands                     |
| [`docs/wallet.md`](docs/wallet.md)                                                                 | The wallet feature: how it differs from core.md, its mock data in tests                       |
| [`docs/nfts.md`](docs/nfts.md)                                                                     | The NFT feature: DAS client, spam and image rules                                             |
| [`docs/test-ids.md`](docs/test-ids.md)                                                             | Séance's own `data-testid` values                                                             |
| [`docs/error-reporting.md`](docs/error-reporting.md)                                               | Séance's Sentry release name                                                                  |
| [`docs/decisions/`](docs/decisions/)                                                               | Séance's own decision records                                                                 |

Pick the **lightest** tool for the question: `pnpm test` (logic) · `pnpm e2e` (CI regression) ·
Storybook (isolated UI) · browser-validation skill (live dev DOM/text) · browser-capture skill (artifacts).

## Agent config (rulesync)

This repo uses [rulesync](https://github.com/dyoshikawa/rulesync) to generate tool-specific files from `.rulesync/`:

| Edit                                                                                 | Do not edit directly                                                                                                |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `AGENTS.md` (canonical)                                                              | —                                                                                                                   |
| `.rulesync/rules/`, `.rulesync/skills/`, `.rulesync/commands/`, `.rulesync/mcp.json` | `.cursor/rules/`, `.cursor/commands/`, `.claude/rules/`, `.claude/skills/`, `.claude/commands/`, `.cursor/mcp.json` |

After changing `.rulesync/**`, run `pnpm sync:agents` and commit the generated outputs. The pre-commit hook (when agent config files are staged) and `pnpm quality-checks` run `pnpm check:agents`, which fails when a generated file differs from its source. Skills sync to `.claude/skills/` (discovered by Cursor and Claude Code). Commands sync to `.cursor/commands/` and `.claude/commands/`.

The `code-comments`, `concision`, `conversation-style`, `decisions`, `documentation`, `git`, `security` and `testing` rules come from [`andrej-kolic/playbook`](https://github.com/andrej-kolic/playbook), set in `rulesync.jsonc` and pinned in `rulesync.lock`. `pnpm rules:outdated` checks for changes, `pnpm rules:update` takes them, and `pnpm rules:install` fetches the pinned versions. Edit them in the playbook repo, not in `.rulesync/rules/`: a file there with the same name replaces the playbook rule. After cloning, run `pnpm rules:install` once: `pnpm check:agents` needs the fetched copies in `.rulesync/rules/.curated/` and otherwise fetches them from GitHub.

## Starter sync

Last sync from turborepo-react-starter: commit `1f1ab18`, 2026-12-26T16:06:01+01:00. Steps: [`docs/template/sync.md`](docs/template/sync.md).

## Gotchas

- **Chrome capture** (`pnpm chrome:debug`, port 9222) and `packages/browser-capture` are optional; not required for SPA dev.
- **Deploy** only when asked: it changes a live site. Commands, credentials and the GitHub workflows: [`docs/template/deploy.md`](docs/template/deploy.md).
