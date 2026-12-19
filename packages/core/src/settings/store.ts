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
  theme: z.enum(['dark', 'light']),
});

export type Settings = z.infer<typeof settingsSchema>;

export interface SettingsState extends Settings {
  setUsername: (username: string) => void;
  setTheme: (theme: Settings['theme']) => void;
}

function validSettings(saved: unknown) {
  const fields = z.record(z.string(), z.unknown()).catch({}).parse(saved);
  const valid: Partial<Settings> = {};
  for (const key of settingsSchema.keyof().options) {
    const result = settingsSchema.shape[key].safeParse(fields[key]);
    if (result.success) Object.assign(valid, { [key]: result.data });
  }
  return valid;
}

/**
 * A settings store saved under the key `settings` to the storage `getStorage`
 * returns: `localStorage` on the web, AsyncStorage on React Native, a file for
 * a CLI. With async storage, saved settings load after the store is made.
 * When `getStorage` throws, as `() => localStorage` does in a browser that
 * blocks storage, the store still works but its settings are not saved.
 * Each saved setting is checked on its own: one with a wrong value, such as
 * `theme: 'blue'`, or a missing one keeps its default, and the others load.
 * React reads it with Zustand's `useStore`, other code with `getState()`.
 */
export function createSettingsStore(getStorage: () => StateStorage) {
  return createStore<SettingsState>()(
    persist(
      (set) => ({
        username: '',
        theme: 'dark',
        setUsername: (username) => set({ username }),
        setTheme: (theme) => set({ theme }),
      }),
      {
        name: 'settings',
        storage: createJSONStorage(getStorage),
        partialize: (state): Settings => ({
          username: state.username,
          theme: state.theme,
        }),
        merge: (saved, current) => ({ ...current, ...validSettings(saved) }),
      },
    ),
  );
}
