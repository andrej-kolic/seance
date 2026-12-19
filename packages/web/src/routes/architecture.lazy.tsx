/**
 * Architecture page (`/architecture`): its component is in
 * `pages/architecture/`, and importing it only here keeps it in its own file.
 */

import { createLazyFileRoute } from '@tanstack/react-router';
import { ArchitecturePage } from '../pages/architecture';

export const Route = createLazyFileRoute('/architecture')({
  component: ArchitecturePage,
});
