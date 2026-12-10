/** Home page (`/`): a short intro with links to the app's pages. */

import React from 'react';
import { createLazyFileRoute, Link } from '@tanstack/react-router';

export const Route = createLazyFileRoute('/')({
  component: HomePage,
});

function HomePage(): React.JSX.Element {
  return (
    <section aria-label="Home" data-testid="home-page">
      <h1>Home</h1>
      <p>Séance: a Solana app that talks to the Phantom wallet.</p>
      <p>
        Connect a wallet with the Connect button at the top of the page to see
        its balance on the <Link to="/wallet">Wallet</Link> page.
      </p>
    </section>
  );
}
