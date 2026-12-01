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
      <p>Seance: a React app built with three bundlers.</p>
      {/* demo: the todos feature */}
      <p>
        Try the <Link to="/todos">todo demo</Link>.
      </p>
    </section>
  );
}
