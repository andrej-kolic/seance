import { useClient } from '@solana/react';
import type { WalletClient } from '../client';

/** The wallet client `WalletClientProvider` publishes. */
export function useWalletClient(): WalletClient {
  return useClient<WalletClient>();
}
