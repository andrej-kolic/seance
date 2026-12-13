import { address } from '@solana/kit';
import { describe, expect, it } from 'vitest';
import { getTokenInfo } from '../token-info';

const DEVNET_USDC = address('4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU');

describe('getTokenInfo', () => {
  it('namesUsdc_forTheDevnetUsdcMint', () => {
    expect(getTokenInfo('devnet', DEVNET_USDC)).toEqual({
      name: 'USD Coin',
      symbol: 'USDC',
      logo: 'usdc',
    });
  });

  it('namesUsdc_forTheMainnetUsdcMint', () => {
    expect(
      getTokenInfo(
        'mainnet',
        address('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'),
      ),
    ).toEqual({ name: 'USD Coin', symbol: 'USDC', logo: 'usdc' });
  });

  it('returnsUndefined_forTheDevnetUsdcMintOnAnotherNetwork', () => {
    expect(getTokenInfo('testnet', DEVNET_USDC)).toBeUndefined();
    expect(getTokenInfo('mainnet', DEVNET_USDC)).toBeUndefined();
  });

  it('returnsUndefined_forAnUnknownMint', () => {
    expect(
      getTokenInfo(
        'devnet',
        address('Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'),
      ),
    ).toBeUndefined();
  });
});
