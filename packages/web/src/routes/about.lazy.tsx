/**
 * About page (`/about`): its component is in `pages/about/`, and importing it
 * only here keeps it in its own file.
 */

import { createLazyFileRoute } from '@tanstack/react-router';
import { AboutPage } from '../pages/about';

export const Route = createLazyFileRoute('/about')({
  component: AboutPage,
});
