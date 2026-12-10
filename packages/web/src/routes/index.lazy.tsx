/**
 * Home page (`/`): its component is in `pages/home/`, and importing it
 * only here keeps it in its own file.
 */

import { createLazyFileRoute } from '@tanstack/react-router';
import { HomePage } from '../pages/home';

export const Route = createLazyFileRoute('/')({
  component: HomePage,
});
