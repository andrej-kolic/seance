import { lamports } from '@solana/kit';
import { formatSol } from '../amount';

describe('formatSol', () => {
  it('showsSolWithUnit_forLamports', () => {
    expect(formatSol(lamports(1_500_000_000n))).toBe('1.5 SOL');
    expect(formatSol(lamports(5000n))).toBe('0.000005 SOL');
  });
});
