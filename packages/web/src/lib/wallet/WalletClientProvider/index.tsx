import React from 'react';
import { ClientProvider } from '@solana/react';
import { useSelectedConnection } from '../network';
import { useNetworkWalletClient } from './hooks/use-network-wallet-client';

/**
 * Publishes the selected network's wallet client to `children`.
 */
export function WalletClientProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const client = useNetworkWalletClient(useSelectedConnection());

  // Only the render before the layout effect lands here; it is never painted.
  if (!client) return null;
  return <ClientProvider client={client}>{children}</ClientProvider>;
}
