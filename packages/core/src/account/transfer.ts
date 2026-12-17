/**
 * What one transaction did to an account, as `getTransfer` returns it, and how
 * a client shows its amount. It reads the account's balances before and after
 * the transaction, as Solana's exchange guide does for deposits
 * (https://solana.com/docs/defi/exchange), so it needs no parser per program.
 */

import {
  decimalFixedPointToString,
  rawDecimalFixedPoint,
  type Address,
} from '@solana/kit';
import type { TokenInfo } from './token-info';

/** The token a transfer moved, such as `{ mint: '4zMM…', decimals: 6 }`. */
export interface TransferToken {
  readonly mint: Address;
  readonly decimals: number;
  /** Left out for a token the app doesn't know; a client shows its mint. */
  readonly info?: TokenInfo;
}

/**
 * What one transaction did to an account. 0.0041 SOL sent:
 *
 * ```ts
 * {
 *   kind: 'sent',
 *   change: -4_100_000n, // in lamports, the fee left out
 *   token: null,         // null for SOL
 *   counterparty: '2GE1…Pyd9',
 * }
 * ```
 *
 * 12.5 USDC received has `kind: 'received'`, `change: 12_500_000n` and
 * `token: { mint: '4zMM…', decimals: 6, info: { symbol: 'USDC', … } }`.
 * A transaction that isn't a plain transfer, such as a swap or a failed one,
 * has `kind: 'other'`, the account's net change in lamports with the fee
 * included, `token: null` and `counterparty: null`.
 */
export interface Transfer {
  readonly kind: 'sent' | 'received' | 'other';
  /** In the smallest unit: negative when the account lost it. */
  readonly change: bigint;
  readonly token: TransferToken | null;
  /** Null when no other account gained or lost the same asset. */
  readonly counterparty: Address | null;
}

/**
 * The `amount` of a token account in a transaction's `preTokenBalances` and
 * `postTokenBalances`, as the RPC returns it.
 */
export interface TokenBalanceFacts {
  readonly accountIndex: number;
  readonly mint: Address;
  readonly owner?: Address;
  readonly uiTokenAmount: {
    readonly amount: string;
    readonly decimals: number;
  };
}

/** The parts of a `getTransaction` reply that `transferOf` reads. */
export interface BalanceFacts {
  /** Every account the transaction loaded; the first one paid the fee. */
  readonly accountKeys: readonly Address[];
  readonly fee: bigint;
  readonly preBalances: readonly bigint[];
  readonly postBalances: readonly bigint[];
  readonly preTokenBalances: readonly TokenBalanceFacts[];
  readonly postTokenBalances: readonly TokenBalanceFacts[];
}

interface TokenChange {
  change: bigint;
  decimals: number;
}

// Each owner's change of each token, by mint:
// Map { owner → Map { mint → { change, decimals } } }.
function tokenChanges(facts: BalanceFacts) {
  const changes = new Map<Address, Map<Address, TokenChange>>();
  const add = (balance: TokenBalanceFacts, sign: bigint) => {
    // Without an owner, the RPC can't say whose wallet holds the tokens.
    if (balance.owner === undefined) return;
    const byMint =
      changes.get(balance.owner) ?? new Map<Address, TokenChange>();
    changes.set(balance.owner, byMint);
    const current = byMint.get(balance.mint) ?? {
      change: 0n,
      decimals: balance.uiTokenAmount.decimals,
    };
    current.change += sign * BigInt(balance.uiTokenAmount.amount);
    byMint.set(balance.mint, current);
  };
  for (const balance of facts.preTokenBalances) add(balance, -1n);
  for (const balance of facts.postTokenBalances) add(balance, 1n);
  return changes;
}

// The account whose change of the same asset is the largest opposite to
// `change`: for 5 SOL sent, the account that gained the most SOL.
function counterpartyOf(
  changes: Iterable<readonly [Address, bigint]>,
  account: Address,
  change: bigint,
): Address | null {
  let found: Address | null = null;
  let largest = 0n;
  for (const [other, otherChange] of changes) {
    const opposite = change < 0n ? otherChange : -otherChange;
    if (other !== account && opposite > largest) {
      found = other;
      largest = opposite;
    }
  }
  return found;
}

/**
 * Works out what the transaction in `facts` did to `account`. One token
 * gained or lost makes a token transfer, if the account's SOL changed only by
 * its fee, or, on a send, also by the deposit of the recipient's new token
 * account. Else a change of SOL makes a SOL transfer. Anything else, such as
 * a swap, is `kind: 'other'`. `tokenInfo` names a token by its mint.
 * @example
 * // account sent 0.0041 SOL to 2GE1…Pyd9 and paid the 0.000005 SOL fee
 * transferOf(account, facts, (mint) => getTokenInfo('devnet', mint));
 * // { kind: 'sent', change: -4_100_000n, token: null, counterparty: '2GE1…' }
 */
export function transferOf(
  account: Address,
  facts: BalanceFacts,
  tokenInfo: (mint: Address) => TokenInfo | undefined,
): Transfer {
  const index = facts.accountKeys.indexOf(account);
  const solChangeAt = (at: number) =>
    (facts.postBalances[at] ?? 0n) - (facts.preBalances[at] ?? 0n);
  const netSol = index < 0 ? 0n : solChangeAt(index);
  const movedSol = netSol + (index === 0 ? facts.fee : 0n);
  const other: Transfer = {
    kind: 'other',
    change: netSol,
    token: null,
    counterparty: null,
  };

  const changes = tokenChanges(facts);
  const own = [...(changes.get(account) ?? [])].filter(
    ([, { change }]) => change !== 0n,
  );
  const [first] = own;
  if (own.length > 1) return other;
  if (first) {
    const [mint, { change, decimals }] = first;
    if (movedSol > 0n || (movedSol < 0n && change > 0n)) return other;
    const info = tokenInfo(mint);
    return {
      kind: change < 0n ? 'sent' : 'received',
      change,
      token: { mint, decimals, ...(info && { info }) },
      counterparty: counterpartyOf(
        [...changes].map(([owner, byMint]) => [
          owner,
          byMint.get(mint)?.change ?? 0n,
        ]),
        account,
        change,
      ),
    };
  }
  if (movedSol === 0n) return other;
  return {
    kind: movedSol < 0n ? 'sent' : 'received',
    change: movedSol,
    token: null,
    counterparty: counterpartyOf(
      facts.accountKeys.map((key, at) => [key, solChangeAt(at)]),
      account,
      movedSol,
    ),
  };
}

const SOL_DECIMALS = 9;

/**
 * The size of `transfer`'s change in whole SOL or tokens, without a sign:
 * -4_100_000n lamports gives '0.0041', and 12_500_000n of a token with 6
 * decimals gives '12.5'.
 */
export function transferAmountToString(transfer: Transfer): string {
  const size = transfer.change < 0n ? -transfer.change : transfer.change;
  return decimalFixedPointToString(
    rawDecimalFixedPoint(
      'unsigned',
      64,
      transfer.token?.decimals ?? SOL_DECIMALS,
    )(size),
  );
}
