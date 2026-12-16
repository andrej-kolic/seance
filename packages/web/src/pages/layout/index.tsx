/**
 * The layout every page renders inside: the header with the page links,
 * the network dropdown and the wallet menu, then the page, then the footer. The
 * root route renders it, so it loads with the app, not in its own file.
 */

import { getRouteApi, Outlet } from '@tanstack/react-router';
import { Background } from '../../components/Background';
import { Footer } from '../../components/Footer';
import { Header } from '../../components/Header';
import { NetworkPicker } from '../../features/wallet/components/NetworkPicker';
import { WalletClientProvider } from '../../lib/wallet/WalletClientProvider';
import { WalletMenu } from '../../features/wallet/components/WalletMenu';

const rootRoute = getRouteApi('__root__');

export function RootLayout() {
  const { title } = rootRoute.useRouteContext();

  return (
    // Around every page, so the header and the pages share one wallet
    // connection on one network:
    // 0011-header-picks-network-and-wallet-on-every-page.
    <WalletClientProvider>
      <div className="flex min-h-dvh flex-col">
        <Header title={title}>
          <NetworkPicker />
          <WalletMenu />
        </Header>
        <div className="relative flex flex-1 flex-col">
          <Background />
          <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8">
            <Outlet />
          </main>
        </div>
        <Footer />
      </div>
    </WalletClientProvider>
  );
}
