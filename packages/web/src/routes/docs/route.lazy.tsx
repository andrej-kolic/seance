/**
 * Layout of every page under `/docs`: its component is in `pages/docs-layout/`,
 * and importing it only here keeps it in its own file.
 */

import { createLazyFileRoute } from '@tanstack/react-router';
import { DocsLayout } from '../../pages/docs-layout';

export const Route = createLazyFileRoute('/docs')({
  component: DocsLayout,
});
