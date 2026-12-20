/**
 * Template page (`/docs/template`): its component is in
 * `pages/docs-template/`, and importing it only here keeps it in its own file.
 */

import { createLazyFileRoute } from '@tanstack/react-router';
import { TemplatePage } from '../../pages/docs-template';

export const Route = createLazyFileRoute('/docs/template')({
  component: TemplatePage,
});
