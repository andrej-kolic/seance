/**
 * The Solana network the user picked, kept in a Zustand store that saves it to
 * the storage each app passes in. Only wallet code reads it, so it is not a
 * setting.
 */

import * as z from 'zod';
import { createStore } from 'zustand/vanilla';
import {
  createJSONStorage,
  persist,
  type StateStorage,
} from 'zustand/middleware';
import { SOLANA_NETWORKS, type SolanaNetwork } from './networks';

const savedNetworkSchema = z.object({
  /**
   * The network the wallet client uses. A build may have no RPC address for
   * it; the app then uses devnet and keeps the saved choice.
   */
  network: z.enum(SOLANA_NETWORKS),
});

type SavedNetwork = z.infer<typeof savedNetworkSchema>;

export interface NetworkState extends SavedNetwork {
  setNetwork: (network: SolanaNetwork) => void;
}

/**
 * A network store saved to `storage` under the key `network`, devnet until the
 * user picks another: `localStorage` on the web, AsyncStorage on React Native,
 * a file for a CLI. A saved value that is not a Solana network, such as
 * `localnet`, is ignored and devnet kept.
 * React reads it with Zustand's `useStore`, other code with `getState()`.
 */
export function createNetworkStore(storage: StateStorage) {
  return createStore<NetworkState>()(
    persist(
      (set) => ({
        network: 'devnet',
        setNetwork: (network) => set({ network }),
      }),
      {
        name: 'network',
        storage: createJSONStorage(() => storage),
        partialize: (state) => ({ network: state.network }),
        merge: (saved, current) => {
          const result = savedNetworkSchema.safeParse(saved);
          return result.success ? { ...current, ...result.data } : current;
        },
      },
    ),
  );
}
