/**
 * Architecture page (`/docs/architecture`): its component is in
 * `pages/docs-architecture/`, and importing it only here keeps it in its own
 * file.
 */

import { createLazyFileRoute } from '@tanstack/react-router';
import { ArchitecturePage } from '../../pages/docs-architecture';

export const Route = createLazyFileRoute('/docs/architecture')({
  component: ArchitecturePage,
});
