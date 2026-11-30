/**
 * Errors page (`/showcase/errors`): buttons that show the route error and app
 * error screens.
 */

import { createLazyFileRoute } from '@tanstack/react-router';
import { ErrorDemos } from '../../features/showcase/ErrorDemos';

export const Route = createLazyFileRoute('/showcase/errors')({
  component: ErrorDemos,
});
