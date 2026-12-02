import React, { useLayoutEffect, useState } from 'react';
import { ClientProvider, useClient } from '@solana/react';
import { createWalletClient, type WalletClient } from './client';
import { useSelectedNetwork } from './network';

/**
 * Publishes the selected network's wallet client to `children`, and builds a
 * new one when the network changes; the old one is disposed, which ends its
 * wallet listeners. As in Kit's example app:
 * https://github.com/anza-xyz/kit/blob/main/examples/react-app/src/context/ClientProvider.tsx
 */
export function WalletClientProvider({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element | null {
  const { network, rpcUrl } = useSelectedNetwork();
  const [client, setClient] = useState<WalletClient | null>(null);

  useLayoutEffect(() => {
    // Built in the effect, so its cleanup owns disposal, also of StrictMode's
    // second build.
    const next = createWalletClient(network, rpcUrl);
    // oxlint-disable-next-line react/set-state-in-effect -- the client wraps wallet listeners only this effect may dispose, as in Kit's example
    setClient(next);
    return () => next[Symbol.dispose]();
  }, [network, rpcUrl]);

  // Only the render before the layout effect lands here; it is never painted.
  if (!client) return null;
  return <ClientProvider client={client}>{children}</ClientProvider>;
}

/** The wallet client `WalletClientProvider` publishes. */
export function useWalletClient(): WalletClient {
  return useClient<WalletClient>();
}
