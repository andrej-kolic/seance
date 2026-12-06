import { useLayoutEffect, useState } from 'react';
import type { SolanaNetwork } from '@repo/core';
import { createWalletClient, type WalletClient } from '../../../client';

/**
 * The wallet client for `network` at `rpcUrl`, or null before the first one
 * is built. A new one is built when either changes, and the old one is
 * disposed, which ends its wallet listeners. As in Kit's example app:
 * https://github.com/anza-xyz/kit/blob/main/examples/react-app/src/context/ClientProvider.tsx
 */
export function useNetworkWalletClient(
  network: SolanaNetwork,
  rpcUrl: string,
): WalletClient | null {
  const [client, setClient] = useState<WalletClient | null>(null);

  useLayoutEffect(() => {
    // Built in the effect, so its cleanup owns disposal, also of StrictMode's
    // second build.
    const next = createWalletClient(network, rpcUrl);
    // oxlint-disable-next-line react/set-state-in-effect -- the client wraps wallet listeners only this effect may dispose, as in Kit's example
    setClient(next);
    return () => next[Symbol.dispose]();
  }, [network, rpcUrl]);

  return client;
}
