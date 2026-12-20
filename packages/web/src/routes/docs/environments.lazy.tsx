/**
 * Environments page (`/docs/environments`): its component is in
 * `pages/docs-environments/`, and importing it only here keeps it in its own
 * file.
 */

import { createLazyFileRoute } from '@tanstack/react-router';
import { EnvironmentsPage } from '../../pages/docs-environments';

export const Route = createLazyFileRoute('/docs/environments')({
  component: EnvironmentsPage,
});
