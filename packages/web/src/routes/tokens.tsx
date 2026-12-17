/**
 * Tokens page route (`/tokens`). No loader: the tokens need the account a
 * wallet connects in the browser, so the page loads them. `tokens.lazy.tsx`
 * imports its component from `src/pages/`, so it loads in its own file.
 */

import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/tokens')();
