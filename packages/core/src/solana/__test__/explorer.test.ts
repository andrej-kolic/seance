import { address } from '@solana/kit';
import { describe, expect, it } from 'vitest';
import { explorerAddressUrl, explorerTransactionUrl } from '../explorer';

const SIGNATURE =
  '5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW';

describe('explorerTransactionUrl', () => {
  it('namesTheCluster_forDevnetAndTestnet', () => {
    expect(explorerTransactionUrl('devnet', SIGNATURE)).toBe(
      `https://explorer.solana.com/tx/${SIGNATURE}?cluster=devnet`,
    );
    expect(explorerTransactionUrl('testnet', SIGNATURE)).toBe(
      `https://explorer.solana.com/tx/${SIGNATURE}?cluster=testnet`,
    );
  });

  it('namesNoCluster_forMainnet', () => {
    expect(explorerTransactionUrl('mainnet', SIGNATURE)).toBe(
      `https://explorer.solana.com/tx/${SIGNATURE}`,
    );
  });

  it('keepsTheSignatureInThePath_whenItHasUrlCharacters', () => {
    expect(explorerTransactionUrl('devnet', 'a?b#c')).toBe(
      'https://explorer.solana.com/tx/a%3Fb%23c?cluster=devnet',
    );
  });
});

const MINT = address('4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU');

describe('explorerAddressUrl', () => {
  it('linksTheAddressPage_withTheClusterOffMainnet', () => {
    expect(explorerAddressUrl('devnet', MINT)).toBe(
      `https://explorer.solana.com/address/${MINT}?cluster=devnet`,
    );
    expect(explorerAddressUrl('mainnet', MINT)).toBe(
      `https://explorer.solana.com/address/${MINT}`,
    );
  });
});
