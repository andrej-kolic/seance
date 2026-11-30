/** Showcase page (`/showcase`): links to one page per demo component. */

import React from 'react';
import { Link } from '@tanstack/react-router';

export function ShowcasePage(): React.JSX.Element {
  return (
    <section aria-label="Showcase" data-testid="showcase-page">
      <h1>Showcase</h1>
      <ul>
        <li>
          <Link to="/showcase/asset-imports">Asset imports</Link>
        </li>
        <li>
          <Link to="/showcase/errors">Errors</Link>
        </li>
        <li>
          <Link to="/showcase/scroller">Scroller</Link>
        </li>
      </ul>
    </section>
  );
}
