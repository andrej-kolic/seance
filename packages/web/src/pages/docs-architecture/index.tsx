/**
 * Architecture page (`/docs/architecture`): a diagram of how Séance's
 * parts connect, and why it is built this way.
 *
 * This file holds the content: texts, links and grid layout. `DiagramBox` and
 * `DiagramArrow` come from the template unchanged and draw any content.
 */

import { REPO_URL, STORYBOOK_URL } from '../../config/links';
import { DiagramArrow } from './DiagramArrow';
import { DiagramBox } from './DiagramBox';

const codeUrl = `${REPO_URL}/tree/main`;

// Each name is the grid area of one box or arrow below. An arrow's area touches
// the two boxes it connects.
const gridAreas = {
  // Here, not a class: TypeScript rejects a style with only `--` properties.
  display: 'grid',
  '--phone-areas': `
    "apps      storybook"
    "apps      displays"
    "apps      ui"
    "wraps     builds"
    "web       web"
    "loads     signs"
    "loads     wallet"
    "loads     next"
    "loads     reuses"
    "core      core"
    "calls-rpc calls-mock"
    "rpc       mock"
  `,
  '--desktop-areas': `
    "next      apps       wallet"
    "next      wraps      signs"
    "next      web        web"
    "reuses    loads      builds"
    "core      core       ui"
    "calls-rpc calls-mock displays"
    "rpc       mock       storybook"
  `,
};

const bundlers = ['Vite', 'Rspack', 'esbuild'];

const notes = [
  {
    title: 'The page holds no RPC key',
    text: 'Mainnet calls go through seance-api, a proxy that holds the RPC provider’s key, since a key in the page is public.',
  },
  {
    title: 'The Solana logic has no React in it',
    text: 'RPC calls, transfer rules and models are plain TypeScript, so a CLI or mobile app could reuse them as they are.',
  },
  {
    title: 'It runs without a network',
    text: 'With an RPC address set to mock, the app answers from a fake ledger and lists a Demo wallet, so it works without a wallet extension.',
  },
];

export function ArchitecturePage() {
  return (
    <section
      className="space-y-10 sm:pt-4"
      aria-label="Architecture"
      data-testid="architecture-page"
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <h1 className="text-balance sm:text-4xl">How Séance fits together</h1>
        <p className="max-w-xl text-lg text-balance text-foreground/75">
          One React app on any of three bundlers, which reads Solana through
          shared logic and signs with the wallet in your browser.
        </p>
      </div>

      <div className="space-y-5">
        <div
          className="grid-cols-2 gap-x-3 [grid-template-areas:var(--phone-areas)] md:grid-cols-3 md:gap-x-5 md:[grid-template-areas:var(--desktop-areas)]"
          style={gridAreas}
        >
          <DiagramBox
            className="[grid-area:apps]"
            name="apps/"
            description="Three thin wrappers around the same app; one setting picks which one runs."
            href={`${codeUrl}/apps`}
          >
            {/* Side by side only from lg: the box is one column wide. */}
            <ul className="mt-2 grid gap-2 text-center font-medium lg:grid-cols-3">
              {bundlers.map((bundler) => (
                <li key={bundler} className="rounded-xl border py-1.5">
                  {bundler}
                </li>
              ))}
            </ul>
          </DiagramBox>
          <DiagramArrow
            className="[grid-area:wraps]"
            label="wraps"
            sentence="Each app in apps/ wraps @repo/web"
          />

          <DiagramBox
            className="[grid-area:wallet]"
            look="dashed"
            name="Wallet"
            description="Phantom or another Solana wallet in the browser: it holds the key and signs each send and message."
            technologies="Wallet Standard"
          />
          <DiagramArrow
            className="[grid-area:signs]"
            label="signs with"
            sentence="@repo/web signs with the wallet"
            up="desktop"
          />

          <DiagramBox
            className="[grid-area:web]"
            look="filled"
            name="@repo/web"
            description="The React app: the dashboard, the tokens, transactions and NFT pages, and the wallet menu."
            technologies="React 19, TanStack Router"
            href={`${codeUrl}/packages/web`}
          />
          <DiagramArrow
            className="[grid-area:loads]"
            label="loads data through"
            sentence="@repo/web loads data through @repo/core"
          />
          <DiagramArrow
            className="[grid-area:builds]"
            label="builds screens from"
            sentence="@repo/web builds screens from @repo/ui"
            up="phone"
          />

          <DiagramBox
            // On a phone it is right below the wallet, with no arrow between.
            className="[grid-area:next] max-md:mt-4"
            look="dashed"
            name="Your next client"
            description="A mobile app, CLI or MCP server you could add without changing the Solana logic."
          />
          <DiagramArrow
            className="[grid-area:reuses]"
            label="would reuse"
            sentence="Your next client would reuse @repo/core"
          />

          <DiagramBox
            className="[grid-area:core]"
            name="@repo/core"
            description="RPC calls, models, transfer rules and stores in plain TypeScript, with no React."
            technologies="Solana Kit, TanStack Query, Zustand, Zod"
            href={`${codeUrl}/packages/core`}
          />
          <DiagramBox
            className="[grid-area:ui]"
            name="@repo/ui"
            description="The components and the dark and light theme."
            technologies="shadcn/ui, Tailwind CSS"
            href={`${codeUrl}/packages/ui`}
          />
          <DiagramArrow
            className="[grid-area:calls-rpc]"
            label="calls over HTTP"
            sentence="@repo/core calls the Solana RPC over HTTP"
          />
          <DiagramArrow
            className="[grid-area:calls-mock]"
            label="calls in development"
            sentence="@repo/core calls the mocked RPC in development"
          />

          <DiagramBox
            className="[grid-area:rpc]"
            look="dashed"
            name="Solana RPC"
            description="Public devnet and testnet; mainnet through the seance-api proxy."
          />
          <DiagramBox
            className="[grid-area:mock]"
            name="Mocked RPC"
            description="Answers in the browser from a fake ledger, so the app runs with no network."
            href={`${codeUrl}/packages/core/src/solana/mocks`}
          />
          <DiagramBox
            className="[grid-area:storybook]"
            name="Storybook"
            description="Shows each component on its own."
            technologies="Vite"
            href={`${codeUrl}/apps/ui-storybook`}
          />
          <DiagramArrow
            className="[grid-area:displays]"
            label="displays"
            sentence="Storybook displays @repo/ui"
            up="desktop"
          />
        </div>
        <p className="text-center text-sm text-foreground/75">
          Filled: the React app. Dashed: not part of the project.
        </p>
        <p className="text-center text-sm text-foreground/75">
          See the components in every state, with fake data:{' '}
          <a href={STORYBOOK_URL} target="_blank" rel="noopener noreferrer">
            open Storybook
          </a>
          .
        </p>
      </div>

      <ul className="grid gap-5 md:grid-cols-3 md:gap-7">
        {notes.map(({ title, text }) => (
          <li key={title}>
            <h2 className="font-semibold">{title}</h2>
            <p className="mt-1.5 text-sm text-foreground/75">{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
