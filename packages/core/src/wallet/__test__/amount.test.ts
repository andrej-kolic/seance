import { describe, expect, it } from 'vitest';
import { parseSolAmount } from '../amount';

describe('parseSolAmount', () => {
  it('returnsLamports_forDecimalSol', () => {
    expect(parseSolAmount('1.5')).toBe(1_500_000_000n);
    expect(parseSolAmount(' 0.000000001 ')).toBe(1n);
  });

  it('returnsNull_forZeroOrNotANumber', () => {
    expect(parseSolAmount('0')).toBeNull();
    expect(parseSolAmount('')).toBeNull();
    expect(parseSolAmount('abc')).toBeNull();
    expect(parseSolAmount('-1')).toBeNull();
  });

  it('returnsNull_forMoreDecimalsThanLamportsHave', () => {
    expect(parseSolAmount('0.0000000001')).toBeNull();
  });
});
