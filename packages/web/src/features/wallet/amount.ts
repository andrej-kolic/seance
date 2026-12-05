import {
  decimalFixedPointToString,
  lamportsToSol,
  type Lamports,
} from '@solana/kit';

/** `lamports` in SOL, with the unit: `1.5 SOL`. */
export function formatSol(lamports: Lamports): string {
  return `${decimalFixedPointToString(lamportsToSol(lamports))} SOL`;
}
