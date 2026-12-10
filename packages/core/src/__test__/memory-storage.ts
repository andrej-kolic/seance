import type { StateStorage } from 'zustand/middleware';

/**
 * A store's storage kept in a `Map`, starting with `initial`, such as
 * `{ settings: '{"state":{"username":"Ana"},"version":0}' }`. `items` shows
 * what the store saved.
 */
export function memoryStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    items,
    storage: {
      getItem: (name) => items.get(name) ?? null,
      setItem: (name, value) => void items.set(name, value),
      removeItem: (name) => void items.delete(name),
    } satisfies StateStorage,
  };
}
