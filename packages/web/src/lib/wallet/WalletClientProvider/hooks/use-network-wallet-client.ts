import { useLayoutEffect, useState } from 'react';
import type { SolanaConnection } from '@repo/core';
import { createWalletClient, type WalletClient } from '../../client';

/**
 * The wallet client for `connection`'s network, or null before the first one
 * is built. A new one is built when the connection changes, and the old one is
 * disposed, which ends its wallet listeners. As in Kit's example app:
 * https://github.com/anza-xyz/kit/blob/main/examples/react-app/src/context/ClientProvider.tsx
 */
export function useNetworkWalletClient(
  connection: SolanaConnection,
): WalletClient | null {
  const [client, setClient] = useState<WalletClient | null>(null);

  useLayoutEffect(() => {
    // Built in the effect, so its cleanup owns disposal, also of StrictMode's
    // second build.
    const next = createWalletClient(connection);
    // oxlint-disable-next-line react/set-state-in-effect -- the client wraps wallet listeners only this effect may dispose, as in Kit's example
    setClient(next);
    return () => next[Symbol.dispose]();
  }, [connection]);

  return client;
}
