import { describe, expect, it } from 'vitest';
import { createSettingsStore } from '../settings/store';
import { memoryStorage } from './memory-storage';

describe('createSettingsStore', () => {
  it('starts with the default settings', () => {
    const { storage } = memoryStorage();

    expect(createSettingsStore(storage).getState().username).toBe('');
  });

  it('saves the settings to the storage, without the setters', () => {
    const { items, storage } = memoryStorage();
    const store = createSettingsStore(storage);

    store.getState().setUsername('Ana');

    expect(JSON.parse(items.get('settings') ?? '{}')).toEqual({
      state: { username: 'Ana' },
      version: 0,
    });
  });

  it('loads settings saved by an earlier store', () => {
    const { storage } = memoryStorage();
    createSettingsStore(storage).getState().setUsername('Ana');

    expect(createSettingsStore(storage).getState().username).toBe('Ana');
  });

  it('keeps the defaults when the saved settings are not valid', () => {
    const { storage } = memoryStorage({
      settings: JSON.stringify({
        state: { username: 42 },
        version: 0,
      }),
    });

    expect(createSettingsStore(storage).getState()).toMatchObject({
      username: '',
    });
  });

  it('loads settings from async storage once it answers', async () => {
    const { storage } = memoryStorage({
      settings: JSON.stringify({ state: { username: 'Ana' }, version: 0 }),
    });
    const store = createSettingsStore({
      ...storage,
      getItem: (name) => Promise.resolve(storage.getItem(name)),
    });

    await store.persist.rehydrate();

    expect(store.getState().username).toBe('Ana');
  });
});
