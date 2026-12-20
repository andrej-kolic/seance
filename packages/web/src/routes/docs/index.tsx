/**
 * `/docs` has no page of its own: it opens the first page in the docs menu.
 */

import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/docs/')({
  beforeLoad: () => {
    redirect({ to: '/docs/architecture', replace: true, throw: true });
  },
});
