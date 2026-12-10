/**
 * The layout every page renders inside: the header with the network dropdown
 * and the wallet menu, the main menu, then the page. The root route renders
 * it, so it loads with the app, not in its own file.
 */

import React from 'react';
import { getRouteApi, Outlet } from '@tanstack/react-router';
import { Header } from '../../components/Header';
import { MainNav } from '../../components/MainNav';
import { NetworkPicker } from '../../features/wallet/components/NetworkPicker';
import { WalletClientProvider } from '../../features/wallet/components/WalletClientProvider';
import { WalletMenu } from '../../features/wallet/components/WalletMenu';

const rootRoute = getRouteApi('__root__');

export function RootLayout(): React.JSX.Element {
  const { title } = rootRoute.useRouteContext();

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
