import { sol, solToLamports, type Lamports } from '@solana/kit';

/** `text` in SOL as lamports, or null when it is not an amount above zero. */
export function parseSolAmount(text: string): Lamports | null {
  try {
    const lamports = solToLamports(sol(text.trim()));
    return lamports > 0n ? lamports : null;
  } catch {
    return null;
  }
}
