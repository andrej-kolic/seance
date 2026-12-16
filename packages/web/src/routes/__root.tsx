/**
 * Root route: the context the router passes down, and the layout every page
 * renders inside, which is in `pages/layout/`.
 */

import { createRootRouteWithContext } from '@tanstack/react-router';
import type { QueryClient } from '@tanstack/react-query';
import { NotFound } from '../components/NotFound';
import { RootLayout } from '../pages/layout';
import { debugLog } from '../utils/debug';

// Here, not in RootLayout: a component logs on every render, and twice per
// render in StrictMode.
debugLog();

// Exported because the route types TypeScript infers in other files name it,
// such as `Route` in `routes/settings.tsx`; an unexported interface fails there
// with TS4023, where a type alias was copied in.
export interface RouterContext {
  title: string;
  // Loaders fill its cache before a page renders.
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  notFoundComponent: NotFound,
});
