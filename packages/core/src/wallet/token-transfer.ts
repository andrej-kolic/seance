/**
 * A token transfer from the connected account, the instructions that send it,
 * and the checks a real network makes before it accepts one. Like
 * `./sol-transfer.ts`, the checks return a reason, not a message, so each
 * client words it its own way.
 */

import {
  decimalFixedPoint,
  decimalFixedPointToString,
  isAddress,
  lamports,
  rawDecimalFixedPoint,
  type Address,
  type InstructionPlan,
  type Lamports,
  type TransactionSigner,
} from '@solana/kit';
import { getTransferToATAInstructionPlanAsync } from '@solana-program/token';
import { FEE_PER_SIGNATURE, rentAllows } from './sol-transfer';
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
 * Whether the account has any of `holding`'s token to send. An emptied token
 * keeps its row, with an amount of 0, and has nothing to send.
 */
export function hasTokensToSend(holding: TokenHolding): boolean {
  return holding.amount > 0n;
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

/**
 * A token transfer: the recipient's wallet address and the amount in the
 * token's smallest unit, such as `250_000n` for 0.25 USDC.
 */
export interface TokenTransfer {
  readonly recipient: Address;
  readonly amount: bigint;
}

/**
 * Reads `text` as an amount of a token with `decimals` decimals, in the
 * token's smallest unit: `('0.25', 6)` gives `250_000n`. Returns null when it
 * is not an amount above zero, or has more decimals than the token.
 */
export function parseTokenAmount(
  text: string,
  decimals: number,
): bigint | null {
  try {
    const { raw } = decimalFixedPoint('unsigned', 64, decimals)(text.trim());
    return raw > 0n ? raw : null;
  } catch {
    return null;
  }
}

/**
 * Reads the transfer from the recipient and amount a user typed, for a token
 * with `decimals` decimals. Returns null if either one is invalid.
 */
export function parseTokenTransfer(
  recipient: string,
  amountText: string,
  decimals: number,
): TokenTransfer | null {
  const trimmed = recipient.trim();
  const amount = parseTokenAmount(amountText, decimals);
  return isAddress(trimmed) && amount !== null
    ? { recipient: trimmed, amount }
    : null;
}

/**
 * Builds the instructions that send `transfer` of `holding`'s token, signed
 * and paid for by `owner`. They create the recipient's token account for the
 * mint first, which does nothing when the account exists, then move the
 * tokens into it.
 */
export function tokenTransferInstructionPlan(
  owner: TransactionSigner,
  holding: TokenHolding,
  transfer: TokenTransfer,
): Promise<InstructionPlan> {
  return getTransferToATAInstructionPlanAsync({
    payer: owner,
    authority: owner,
    source: holding.source,
    mint: holding.mint,
    recipient: transfer.recipient,
    amount: transfer.amount,
    decimals: holding.decimals,
  });
}

/**
 * What the network says about a token transfer's recipient, for one mint:
 * - `isWallet`: the address is a wallet, or holds nothing yet. False for an
 *   account that a program owns or that stores data, such as a token
 *   account, a mint, a program or a stake account: no key signs for it, so
 *   no one could move tokens sent to it.
 * - `tokenAccount`: the address of the wallet's token account for the mint,
 *   which the send pays into, whether it exists yet or not.
 * - `hasTokenAccount`: the wallet already has its token account for the mint,
 *   so the send doesn't create one.
 * - `isUnused`: the address holds no SOL and has no transactions, as a
 *   mistyped address does. A send to it still lands, and no one can use the
 *   tokens, so a client asks the user to check the address first, as Phantom
 *   does.
 */
export interface TokenRecipient {
  readonly isWallet: boolean;
  readonly tokenAccount: Address;
  readonly hasTokenAccount: boolean;
  readonly isUnused: boolean;
}

/**
 * What a client knows from the network when it checks a token transfer. A
 * value is missing while it is still loading.
 * - `balance`: the sender's SOL balance, which pays the fee and the rent.
 * - `tokenAccountRent`: what creating a token account costs, in lamports.
 */
export interface TokenTransferFacts {
  readonly balance?: Lamports;
  readonly fee?: Lamports;
  readonly rentExemptMinimum?: Lamports;
  readonly recipient?: TokenRecipient;
  readonly tokenAccountRent?: Lamports;
}

/**
 * Why a token transfer would be refused, or would lose the tokens:
 * - `recipient-not-wallet`: the recipient is not a wallet (see
 *   `TokenRecipient`). A real network accepts the send, but no wallet
 *   controls the tokens it receives.
 * - `recipient-is-source`: the recipient's token account is the one the
 *   tokens are in, so they would stay where they are, and the send would
 *   still cost the fee. A send to one's own address from another token
 *   account isn't refused: it gathers the tokens into this one.
 * - `insufficient-tokens`: the amount is more than the account holds.
 * - `insufficient-sol`: the SOL balance can't pay `cost`, the network fee
 *   plus the recipient's new token account when it has none.
 * - `sender-below-minimum`: paying `cost` would leave the sender some SOL, but
 *   less than `minimum`.
 */
export type TokenTransferRefusal =
  | Readonly<{ reason: 'recipient-not-wallet' }>
  | Readonly<{ reason: 'recipient-is-source' }>
  | Readonly<{ reason: 'insufficient-tokens' }>
  | Readonly<{ reason: 'insufficient-sol'; cost: Lamports }>
  | Readonly<{
      reason: 'sender-below-minimum';
      cost: Lamports;
      minimum: Lamports;
    }>;

/**
 * Whether a token send to `recipient` creates the recipient's token account:
 * true for a wallet with none for the mint, false for a wallet that has one
 * or an address that is not a wallet, and undefined while `recipient` loads.
 */
export function createsTokenAccount(
  recipient: TokenRecipient | undefined,
): boolean | undefined {
  return recipient && recipient.isWallet && !recipient.hasTokenAccount;
}

/**
 * Returns what creating the recipient's token account costs, in lamports,
 * when the send creates it because the recipient is a wallet with none for
 * the mint. Returns undefined when the send creates none, or while the
 * recipient or the rent is still loading.
 */
export function newTokenAccountRent({
  recipient,
  tokenAccountRent,
}: TokenTransferFacts): Lamports | undefined {
  return createsTokenAccount(recipient) ? tokenAccountRent : undefined;
}

/**
 * Whether a token send must wait: true while `facts` has no recipient answer,
 * or, when the send creates the recipient's token account, no rent, because
 * either is still loading or failed to load. Unlike a SOL send, a failed
 * recipient check doesn't let the send go: no network refuses a send to a
 * token account, so nothing else would stop tokens that no one could use.
 * Without the rent, the form could neither show what the new account costs
 * nor check that the SOL balance pays for it.
 */
export function tokenTransferUnchecked(facts: TokenTransferFacts): boolean {
  const creates = createsTokenAccount(facts.recipient);
  return (
    creates === undefined || (creates && facts.tokenAccountRent === undefined)
  );
}

/**
 * What a token transfer costs in SOL: the network fee, plus the rent of the
 * recipient's token account when the send creates it. Until the fee loads, it
 * uses `FEE_PER_SIGNATURE`. Returns undefined while it can't tell yet whether
 * the send creates the account, or while the rent of one it creates loads.
 */
export function tokenTransferCost({
  fee = FEE_PER_SIGNATURE,
  recipient,
  tokenAccountRent,
}: TokenTransferFacts): Lamports | undefined {
  if (createsTokenAccount(recipient) === false) return fee;
  const rent = newTokenAccountRent({ recipient, tokenAccountRent });
  return rent === undefined ? undefined : lamports(fee + rent);
}

/**
 * Checks `transfer` of `holding`'s token against what a real network would
 * do. Returns why it would be refused, lose the tokens or do nothing, or
 * null. Until a value in `facts` loads, the checks that need it are skipped.
 */
export function tokenTransferRefusal(
  holding: TokenHolding,
  transfer: TokenTransfer,
  facts: TokenTransferFacts,
): TokenTransferRefusal | null {
  if (facts.recipient?.tokenAccount === holding.source)
    return { reason: 'recipient-is-source' };
  if (facts.recipient?.isWallet === false)
    return { reason: 'recipient-not-wallet' };
  if (transfer.amount > holding.amount)
    return { reason: 'insufficient-tokens' };

  const { balance, rentExemptMinimum } = facts;
  const cost = tokenTransferCost(facts);
  if (balance === undefined || cost === undefined) return null;
  if (cost > balance) return { reason: 'insufficient-sol', cost };
  if (
    rentExemptMinimum !== undefined &&
    !rentAllows(balance, balance - cost, rentExemptMinimum)
  )
    return { reason: 'sender-below-minimum', cost, minimum: rentExemptMinimum };
  return null;
}
