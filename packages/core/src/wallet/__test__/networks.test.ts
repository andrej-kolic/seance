import { describe, expect, it } from 'vitest';
import { networkFor, networksWithRpc } from '../networks';

const DEVNET = 'https://rpc.example.com/devnet';
const MAINNET = 'https://rpc.example.com/mainnet';

describe('networksWithRpc', () => {
  it('listsOnlyNetworksWithAnAddress_inThePageOrder', () => {
    expect(networksWithRpc({ mainnet: MAINNET, devnet: DEVNET })).toEqual([
      'devnet',
      'mainnet',
    ]);
  });
});

describe('networkFor', () => {
  it('returnsSavedNetworkAndItsAddress_whenItHasAnAddress', () => {
    expect(networkFor('mainnet', { devnet: DEVNET, mainnet: MAINNET })).toEqual(
      { network: 'mainnet', rpcUrl: MAINNET },
    );
  });

  it('returnsDevnet_whenSavedNetworkHasNoAddress', () => {
    expect(networkFor('mainnet', { devnet: DEVNET })).toEqual({
      network: 'devnet',
      rpcUrl: DEVNET,
    });
  });
});
