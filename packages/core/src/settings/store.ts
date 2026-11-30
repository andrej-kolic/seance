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

const settingsSchema = z.object({
  /** The user's name; empty when not set. */
  username: z.string(),
  hideCompleted: z.boolean(), // demo: the todos feature
});

export type Settings = z.infer<typeof settingsSchema>;

export type SettingsState = Settings & {
  setUsername: (username: string) => void;
  setHideCompleted: (hideCompleted: boolean) => void; // demo: the todos feature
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
        hideCompleted: false, // demo: the todos feature
        setUsername: (username) => set({ username }),
        setHideCompleted: (hideCompleted) => set({ hideCompleted }), // demo: the todos feature
      }),
      {
        name: 'settings',
        storage: createJSONStorage(() => storage),
        partialize: (state): Settings => ({
          username: state.username,
          hideCompleted: state.hideCompleted, // demo: the todos feature
        }),
        merge: (saved, current) => {
          const result = settingsSchema.partial().safeParse(saved);
          return result.success ? { ...current, ...result.data } : current;
        },
      },
    ),
  );
}
