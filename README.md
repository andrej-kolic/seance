<div align="center">

<img src="packages/web/public/images/favicon.svg" alt="" width="96" />

# Séance

A Solana wallet dashboard: connect a wallet to see what it holds, send SOL and tokens, and sign messages.

**[Try the demo](https://seance-dev.andrejkolic.com)** · **[Open the app](https://seance.andrejkolic.com)**

The demo has a built-in wallet and fake data. The app uses your own wallet on the real Solana networks, starting on devnet, where SOL is free test money.

</div>

## What Séance does

- **Wallets**: connect Phantom, Solflare or another installed Solana wallet, and switch between them from the header.
- **Networks**: pick devnet, testnet or mainnet.
- **Dashboard**: see the address, SOL balance, tokens and recent transactions on one page.
- **Send**: send SOL or a token, with the network fee shown first.
- **Sign**: sign a text message with the wallet.
- **Tokens**: list every token the wallet holds.
- **Transactions**: see what each transaction sent or received, and load older ones.
- **NFTs**: browse the wallet's NFTs on devnet and mainnet, with likely spam hidden.

The E2E tests run against a mocked Solana network, so they need no wallet. More: [wallet](docs/wallet.md) · [NFTs](docs/nfts.md) · [mocked network](docs/rpc.md)

<!-- docs/template/features.md links to this anchor. -->

<a id="why-this-starter"></a>

## How it's built

Séance is built on [`turborepo-react-starter`](https://github.com/andrej-kolic/turborepo-react-starter), a monorepo starter for React apps. Everything below comes from it and works out of the box.

- **Bundler-independent app**\
  One app in `@repo/web`, wrapped by Vite, Rspack and esbuild. [T0006-bundler-independent-app](docs/template/decisions/T0006-bundler-independent-app.md)
- **Built for coding agents**\
  Eyes on the running app in any environment: local, cloud, SSH or headless, with or without MCP; rules, skills and tools shared across agents. [Guide](.claude/skills/x-browser-validation/SKILL.md)
- **Ready-made stack**\
  React 19, Tailwind CSS, shadcn/ui, TanStack Router, TanStack Query, Zustand, Zod, MSW for a mocked API, Sentry. [What's inside](#whats-inside)
- **Shared business logic**\
  API calls, models and stores in `@repo/core`, reusable by mobile, CLI or MCP clients. [Guide](docs/template/core.md)
- **Web UI library**\
  shadcn/ui components and the dark and light theme in `@repo/ui`, developed in Storybook and published to GitHub Pages. [Guide](docs/template/styling.md) · [Storybook](https://andrej-kolic.github.io/seance/)
- **Integrated toolchain**\
  pnpm and Turborepo with caching, TypeScript 7, oxlint and oxfmt, Vitest, Playwright, dev and preview servers for every bundler, commit hooks with commitlint, Knip and Dependabot.
- **Type-safe validation**\
  Zod-validated API, models and env; type-checked routes. [Env](docs/template/env.md) · [Routing](docs/template/routing.md)
- **Opt-in features**\
  Sentry error reporting and an MSW mocked API, with zero bundle cost until configured. [Sentry](docs/template/error-reporting.md) · [Mock](docs/rpc.md)
- **CI quality gates**\
  E2E tests, bundle size limits and dev server checks on every bundler; weekly performance check. [E2E](docs/template/e2e.md) · [Size](docs/template/bundle-size.md)
- **AWS and Netlify deployment**\
  AWS (CloudFront, S3, HTTPS) and Netlify, deployed from GitHub or your machine. [Guide](docs/template/deploy.md)

See [all features](docs/template/features.md).

## Quick start

```bash
cp .env.example .env
pnpm install
pnpm dev:app    # app on the bundler set by BUNDLER in .env (default web-vite)
pnpm dev:ui     # Storybook for @repo/ui and components of @repo/web
```

| Task        | Command                                            |
| ----------- | -------------------------------------------------- |
| Build all   | `pnpm build`                                       |
| Unit tests  | `pnpm test`                                        |
| Lint        | `pnpm lint`                                        |
| Bundle size | `pnpm check:size`                                  |
| E2E         | see [`docs/template/e2e.md`](docs/template/e2e.md) |

`pnpm dev` starts every bundler, Storybook and all watchers at once; use it only when you need all of them.

## What's inside

![Diagram of Séance: three bundler apps wrap @repo/web, which signs with the browser's wallet, loads data through @repo/core and builds screens from @repo/ui; @repo/core calls the Solana RPC, or the mocked RPC in development](docs/images/architecture.png)

Apps (`apps/`):

- `web-vite`, `web-rspack`, `web-esbuild`: the same app on three bundlers
- `ui-storybook`: Storybook for `@repo/ui` and components of `@repo/web`, which get fake data. [0020-storybook-shows-web-components-with-fake-data](docs/decisions/0020-storybook-shows-web-components-with-fake-data.md)

Packages (`packages/`) export source with no build step of their own, except `commons`:

- `web`: the React app, developed as a library
- `core`: logic every client shares (API functions, models, settings store, mocked API), with no React, DOM or Node APIs: [add a feature](docs/template/core.md)
- `ui`: stub React component library
- `commons`: stub shared library, compiled with tsdown; apps import its `dist/`, which Turbo builds first
- `client-types`: bundler-neutral types for client code (`import.meta.env`, asset imports) and the Zod schema the build validates env values against
- `dev-tools`: development helpers, not for app code
- `browser-tools`: CLI that checks the running page (`pnpm browser snapshot`, `validate`, `read`)
- `browser-capture`: CLI that records HAR files, traces and Web Vitals
- `e2e`: Playwright regression tests against preview builds
- `oxlint-config`, `typescript-config`: shared lint and TypeScript configs

Infra (`infra/`): `aws` (CloudFormation with CloudFront, S3 and ACM) and `netlify` deploy scripts.

## Browser support

Every app builds for the `browserslist` query in the root `package.json`, `baseline widely available`, which moves forward as browsers age. Edit it to change the target.

## Documentation

Docs about this template live in `docs/template/`. A repo made from it never adds its own text there: it syncs them from [`andrej-kolic/turborepo-react-starter`](https://github.com/andrej-kolic/turborepo-react-starter) and deletes the text about code it removed. Its own docs go in the rest of `docs/`. Why: [T0033-no-project-text-in-template-docs](docs/template/decisions/T0033-no-project-text-in-template-docs.md)

- [`docs/template/features.md`](docs/template/features.md): everything this template does for you
- [`docs/template/e2e.md`](docs/template/e2e.md): run and extend the E2E tests
- [`docs/template/bundle-size.md`](docs/template/bundle-size.md): the bundle size check, how to block merges on it, and how to raise a limit
- [`docs/template/error-reporting.md`](docs/template/error-reporting.md): turn on Sentry error reporting
- [`docs/template/browser-validation.md`](docs/template/browser-validation.md): check the page with `--attach`, remote URLs, SSH tunnels, Storybook
- [`docs/template/design-spec-validation.md`](docs/template/design-spec-validation.md): check a component against a design
- [`docs/template/app-url.md`](docs/template/app-url.md): how tools find the app URL and ports
- [`docs/template/component-validation-contract.md`](docs/template/component-validation-contract.md): `data-testid` rules and registry
- [`docs/template/decisions/`](docs/template/decisions/): why the repo works the way it does
- [`packages/browser-tools/README.md`](packages/browser-tools/README.md), [`packages/browser-capture/README.md`](packages/browser-capture/README.md): Chrome, page-check and capture commands (`pnpm chrome:debug`, `pnpm browser`, `pnpm capture`) and their flags
- [`AGENTS.md`](AGENTS.md): instructions for AI agents

## Contributing

Issues and pull requests are welcome: see [`CONTRIBUTING.md`](CONTRIBUTING.md). Report security problems as described in [`SECURITY.md`](SECURITY.md).

## License

[MIT](LICENSE), except `infra/aws`, which is based on an AWS sample and stays under [Apache-2.0](infra/aws/LICENSE).

In a repo made from this template, add your own copyright line to `LICENSE` (MIT requires keeping the existing one), and replace the contact in `CODE_OF_CONDUCT.md` and the link in `SECURITY.md`.
