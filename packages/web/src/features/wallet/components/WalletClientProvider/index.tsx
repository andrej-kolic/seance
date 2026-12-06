import React from 'react';
import { ClientProvider, useClient } from '@solana/react';
import type { WalletClient } from '../../client';
import { useSelectedNetwork } from '../../network';
import { useNetworkWalletClient } from './hooks/use-network-wallet-client';

/**
 * Publishes the selected network's wallet client to `children`.
 */
export function WalletClientProvider({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element | null {
  const { network, rpcUrl } = useSelectedNetwork();
  const client = useNetworkWalletClient(network, rpcUrl);

  // Only the render before the layout effect lands here; it is never painted.
  if (!client) return null;
  return <ClientProvider client={client}>{children}</ClientProvider>;
}

/** The wallet client `WalletClientProvider` publishes. */
export function useWalletClient(): WalletClient {
  return useClient<WalletClient>();
}
