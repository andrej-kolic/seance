import { address } from '@solana/kit';
import { describe, expect, it } from 'vitest';
import { tokenAmountToString, type TokenHolding } from '../token-holding';

const HOLDING: TokenHolding = {
  source: address('So11111111111111111111111111111111111111112'),
  mint: address('4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU'),
  decimals: 6,
  amount: 12_500_000n,
};

describe('tokenAmountToString', () => {
  it('showsWholeTokens_withoutTrailingZeros', () => {
    expect(tokenAmountToString(HOLDING)).toBe('12.5');
    expect(tokenAmountToString({ ...HOLDING, amount: 0n })).toBe('0');
    expect(tokenAmountToString({ ...HOLDING, amount: 1n, decimals: 9 })).toBe(
      '0.000000001',
    );
    expect(tokenAmountToString({ ...HOLDING, amount: 7n, decimals: 0 })).toBe(
      '7',
    );
  });
});
