import { Link } from '@tanstack/react-router';
import './styles.css';

/** Links to each top-level page, shown under the header on all of them. */
export function MainNav() {
  return (
    <nav className="MainNav" aria-label="Main">
      <Link to="/" className="MainNav__link" activeOptions={{ exact: true }}>
        Home
      </Link>
      <Link to="/wallet" className="MainNav__link">
        Wallet
      </Link>
      <Link to="/nfts" className="MainNav__link">
        NFTs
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
