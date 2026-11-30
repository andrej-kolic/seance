import React from 'react';
import { Link } from '@tanstack/react-router';
import './styles.css';

/** Links to each top-level page, shown under the header on all of them. */
export function MainNav(): React.ReactNode {
  return (
    <nav className="MainNav" aria-label="Main">
      <Link to="/" className="MainNav__link" activeOptions={{ exact: true }}>
        Home
      </Link>
      {/* demo: the todos feature */}
      <Link to="/todos" className="MainNav__link">
        Todos
      </Link>
      {/* demo: the showcase feature */}
      <Link to="/showcase" className="MainNav__link">
        Showcase
      </Link>
      <Link to="/settings" className="MainNav__link">
        Settings
      </Link>
      <Link to="/about" className="MainNav__link">
        About
      </Link>
    </nav>
  );
}
