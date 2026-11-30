/**
 * Root route: the layout every page renders inside, and the context the router
 * passes down.
 */

import React from 'react';
import { createRootRouteWithContext, Outlet } from '@tanstack/react-router';
import type { QueryClient } from '@tanstack/react-query';
import { Header } from '../components/Header';
import { MainNav } from '../components/MainNav';
import { NotFound } from '../components/NotFound';
import { debugLog } from '../utils/debug';

type RouterContext = {
  title: string;
  // Loaders fill its cache before a page renders.
  queryClient: QueryClient;
};

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  notFoundComponent: NotFound,
});

function RootLayout(): React.JSX.Element {
  const { title } = Route.useRouteContext();
  debugLog();

  return (
    <main className="WebApp">
      <Header title={title} />
      <MainNav />
      <Outlet />
    </main>
  );
}
