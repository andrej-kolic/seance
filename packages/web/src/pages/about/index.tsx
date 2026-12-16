/**
 * About page (`/about`): the three sites that run Séance, and what each runs
 * on, then the template Séance is made from.
 */

import { StarterOverview } from './StarterOverview';

export function AboutPage() {
  return (
    <section className="space-y-4" aria-label="About" data-testid="about-page">
      <h1>About</h1>
      <p>Séance runs on three sites, each a build of the same code:</p>
      <dl className="[&_dd]:mb-4 [&_dd]:text-foreground/75">
        <dt>
          <a href="https://seance.andrejkolic.com">seance.andrejkolic.com</a>
        </dt>
        <dd>
          Production: Solana's public devnet and testnet, and mainnet through
          Séance's own RPC proxy. Connects any Solana wallet the browser has.
        </dd>
        <dt>
          <a href="https://seance-staging.andrejkolic.com">
            seance-staging.andrejkolic.com
          </a>
        </dt>
        <dd>
          Staging: the latest commit on main, on the same networks as
          production.
        </dd>
        <dt>
          <a href="https://seance-dev.andrejkolic.com">
            seance-dev.andrejkolic.com
          </a>
        </dt>
        <dd>
          Development: every network, mainnet included, on a mocked RPC with
          fake balances, tokens and transactions, and a Demo wallet next to
          Phantom, so it works without the extension.
        </dd>
      </dl>
      <StarterOverview />
    </section>
  );
}
