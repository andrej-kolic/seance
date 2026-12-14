import { describe, expect, it } from 'vitest';
import { networksWithRpc } from '../networks';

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
