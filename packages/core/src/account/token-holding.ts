/**
 * A token the connected account holds, as `getTokenHoldings` returns it, and
 * how a client shows its amount.
 */

import {
  decimalFixedPointToString,
  rawDecimalFixedPoint,
  type Address,
} from '@solana/kit';
import type { TokenInfo } from './token-info';

/**
 * One token the connected account holds, as `getTokenHoldings` returns
 * it. For 12.5 devnet USDC:
 *
 * ```ts
 * {
 *   source: 'Bp3k…',  // the row's `pubkey`: the account that holds the token
 *   mint: '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU',
 *   decimals: 6,
 *   amount: 12_500_000n, // in the token's smallest unit
 *   info: { name: 'USD Coin', symbol: 'USDC', logo: 'usdc' },
 * }
 * ```
 *
 * `info` is left out for a token the app doesn't know; a client then shows
 * its mint address.
 */
export interface TokenHolding {
  readonly source: Address;
  readonly mint: Address;
  readonly decimals: number;
  readonly amount: bigint;
  readonly info?: TokenInfo;
}

/**
 * The amount of `holding`'s token in whole tokens, for display: 12_500_000n
 * with 6 decimals gives '12.5', and 1n with 9 decimals gives '0.000000001'.
 */
export function tokenAmountToString(holding: TokenHolding): string {
  return decimalFixedPointToString(
    rawDecimalFixedPoint('unsigned', 64, holding.decimals)(holding.amount),
  );
}
