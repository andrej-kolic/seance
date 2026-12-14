/**
 * Old wallet page route (`/wallet`): the dashboard at `/` took its place, so
 * it sends saved links there. Why:
 * docs/decisions/0015-dashboard-at-root-replaces-wallet-page.md
 */

import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/wallet')({
  beforeLoad: () => {
    // oxlint-disable-next-line typescript/only-throw-error -- TanStack Router redirects by throwing its redirect object
    throw redirect({ to: '/', replace: true });
  },
});
