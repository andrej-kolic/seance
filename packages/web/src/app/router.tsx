/**
 * The app's single router, built from the generated route tree. `WebApp`
 * renders it; `Register` makes every `Link`, `navigate` and hook type-check
 * against these routes.
 */

import { createRouter, type RouterHistory } from '@tanstack/react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { routeTree } from '../routeTree.gen';
import { RouteError } from '../components/RouteError';

/**
 * Builds a router with the app's routes and settings, and wraps the app in
 * `queryClient`, which loaders read from the router context. Tests pass a
 * memory history and their own client; the app uses `router`, on the browser's
 * history.
 */
export function createAppRouter(
  history?: RouterHistory,
  queryClient = new QueryClient(),
) {
  return createRouter({
    routeTree,
    history,
    defaultErrorComponent: RouteError,
    // Query decides when data is stale, so a preload always runs the loader,
    // which then reads Query's cache.
    defaultPreloadStaleTime: 0,
    // WebApp passes the real title through RouterProvider's context prop.
    context: { title: '', queryClient },
    Wrap: ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
}

export const router = createAppRouter();

declare module '@tanstack/react-router' {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- module augmentation needs an interface to merge into
  interface Register {
    router: typeof router;
  }
}
