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
import { NetworkPicker } from '../features/wallet/components/NetworkPicker';
import { WalletClientProvider } from '../features/wallet/components/WalletClientProvider';
import { WalletMenu } from '../features/wallet/components/WalletMenu';
import { debugLog } from '../utils/debug';

// Here, not in RootLayout: a component logs on every render, and twice per
// render in StrictMode.
debugLog();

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

  return (
    // Around every page, so the header and the pages share one wallet
    // connection on one network:
    // 0011-header-picks-network-and-wallet-on-every-page.
    <WalletClientProvider>
      <main className="WebApp">
        <Header title={title}>
          <NetworkPicker />
          <WalletMenu />
        </Header>
        <MainNav />
        <Outlet />
      </main>
    </WalletClientProvider>
  );
}
