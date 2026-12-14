import { describe, expect, it } from 'vitest';
import { connectionFor, realConnection } from '../connection';

const devnet = realConnection('devnet', 'https://rpc.example.com/devnet');
const mainnet = realConnection('mainnet', 'https://rpc.example.com/mainnet');

describe('connectionFor', () => {
  it('returnsSavedNetworksConnection_whenItHasOne', () => {
    expect(connectionFor('mainnet', { devnet, mainnet })).toBe(mainnet);
  });

  it('returnsDevnetsConnection_whenSavedNetworkHasNone', () => {
    expect(connectionFor('mainnet', { devnet })).toBe(devnet);
  });
});
