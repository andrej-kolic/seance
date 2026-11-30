import React from 'react';
import { render } from '@testing-library/react';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { QueryClient } from '@tanstack/react-query';
import { AppErrorBoundary } from '../../components/AppErrorBoundary';
import { createAppRouter } from '../router';

/**
 * Renders the whole app's router at `path`, inside `AppErrorBoundary` as in
 * `WebApp`, with a new Query cache that never retries; returns the router.
 */
export function renderAt(path: string) {
  const router = createAppRouter(
    createMemoryHistory({ initialEntries: [path] }),
    // retry: a failed refetch would otherwise wait out 3 retries
    new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  );
  // as in WebApp, so a test can tell the route error screen from the app error
  // screen
  render(
    <AppErrorBoundary>
      <RouterProvider router={router} context={{ title: 'Test app' }} />
    </AppErrorBoundary>,
  );
  return router;
}
