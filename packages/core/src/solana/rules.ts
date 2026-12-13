/**
 * Rules a real Solana network enforces on every transaction: the fee per
 * signature, and the minimum balance an account must keep, which depends on
 * how many bytes it stores. The transfer
 * checks and the fake chain both apply them.
 */

import { lamports } from '@solana/kit';

/**
 * Solana's fee for one signature. A transfer has one signature, so this is its
 * fee whenever the RPC's own fee isn't known yet.
 */
export const FEE_PER_SIGNATURE = lamports(5000n);

/** The size, in bytes, of a Token program token account. */
export const TOKEN_ACCOUNT_SIZE = 165n;

/**
 * Whether a real network lets an account's balance go from `before` to
 * `after` lamports. The account must end empty or with at least `minimum`,
 * except that an account already below `minimum` may stay below it as long as
 * it receives nothing.
 */
export function rentAllows(
  before: bigint,
  after: bigint,
  minimum: bigint,
): boolean {
  if (after === 0n || after >= minimum) return true;
  const wasBelowMinimum = before > 0n && before < minimum;
  return wasBelowMinimum && after <= before;
}
