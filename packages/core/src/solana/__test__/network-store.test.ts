import { describe, expect, it } from 'vitest';
import { memoryStorage } from '../../__test__/memory-storage';
import { createNetworkStore } from '../network-store';

describe('createNetworkStore', () => {
  it('startsOnDevnet_whenNothingIsSaved', () => {
    const { storage } = memoryStorage();

    expect(createNetworkStore(storage).getState().network).toBe('devnet');
  });

  it('savesTheNetworkUnderItsOwnKey_withoutTheSetter', () => {
    const { items, storage } = memoryStorage();

    createNetworkStore(storage).getState().setNetwork('testnet');

    expect(JSON.parse(items.get('network') ?? '{}')).toEqual({
      state: { network: 'testnet' },
      version: 0,
    });
  });

  it('loadsTheNetwork_savedByAnEarlierStore', () => {
    const { storage } = memoryStorage();
    createNetworkStore(storage).getState().setNetwork('mainnet');

    expect(createNetworkStore(storage).getState().network).toBe('mainnet');
  });

  it('staysOnDevnet_whenTheSavedNetworkIsNotASolanaNetwork', () => {
    const { storage } = memoryStorage({
      network: JSON.stringify({ state: { network: 'localnet' }, version: 0 }),
    });

    expect(createNetworkStore(storage).getState().network).toBe('devnet');
  });
});
