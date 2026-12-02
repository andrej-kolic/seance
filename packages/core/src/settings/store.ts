/**
 * The user's settings, kept in a Zustand store that saves them to the storage
 * each app passes in.
 */

import * as z from 'zod';
import { createStore } from 'zustand/vanilla';
import {
  createJSONStorage,
  persist,
  type StateStorage,
} from 'zustand/middleware';
import { SOLANA_NETWORKS, type SolanaNetwork } from '../wallet/networks';

const settingsSchema = z.object({
  /** The user's name; empty when not set. */
  username: z.string(),
  /**
   * The Solana network the wallet page uses. A build may have no RPC address
   * for it; the app then uses devnet and keeps the saved choice.
   */
  network: z.enum(SOLANA_NETWORKS),
});

export type Settings = z.infer<typeof settingsSchema>;

export type SettingsState = Settings & {
  setUsername: (username: string) => void;
  setNetwork: (network: SolanaNetwork) => void;
};

/**
 * A settings store saved to `storage` under the key `settings`: `localStorage`
 * on the web, AsyncStorage on React Native, a file for a CLI. With async
 * storage, saved settings load after the store is made.
 * Saved settings with a wrong type, such as `username: 42`, are ignored and the
 * defaults kept; a missing one keeps its default.
 * React reads it with Zustand's `useStore`, other code with `getState()`.
 */
export function createSettingsStore(storage: StateStorage) {
  return createStore<SettingsState>()(
    persist(
      (set) => ({
        username: '',
        network: 'devnet',
        setUsername: (username) => set({ username }),
        setNetwork: (network) => set({ network }),
      }),
      {
        name: 'settings',
        storage: createJSONStorage(() => storage),
        partialize: (state): Settings => ({
          username: state.username,
          network: state.network,
        }),
        merge: (saved, current) => {
          const result = settingsSchema.partial().safeParse(saved);
          return result.success ? { ...current, ...result.data } : current;
        },
      },
    ),
  );
}
