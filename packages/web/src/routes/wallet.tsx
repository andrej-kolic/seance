/**
 * Wallet page route (`/wallet`). No loader: the balance needs the account a
 * wallet connects in the browser, so the page loads it. `wallet.lazy.tsx`
 * imports its component from `src/pages/`, so it loads in its own file.
 */

import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/wallet')();
