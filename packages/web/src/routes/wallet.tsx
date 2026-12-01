/**
 * Wallet page route (`/wallet`). No loader: the balance needs the account a
 * wallet connects in the browser, so the page loads it. Its component is in
 * `wallet.lazy.tsx`, so it loads in its own file.
 */

import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/wallet')();
