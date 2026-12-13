import { address } from '@solana/kit';
import { describe, expect, it } from 'vitest';
import { faucetUrl } from '../faucet';

const OWNER = address('GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp');

describe('faucetUrl', () => {
  it('fillsInTheAddressAndNetwork_forDevnetAndTestnet', () => {
    expect(faucetUrl('devnet', OWNER)).toBe(
      `https://faucet.solana.com/?walletAddress=${OWNER}&cluster=devnet`,
    );
    expect(faucetUrl('testnet', OWNER)).toBe(
      `https://faucet.solana.com/?walletAddress=${OWNER}&cluster=testnet`,
    );
  });

  it('returnsNull_forMainnet', () => {
    expect(faucetUrl('mainnet', OWNER)).toBeNull();
  });
});
