/**
 * A SOL transfer from the connected account, the instructions that send it,
 * and the checks a real network makes before it accepts one. The checks
 * return a reason, not a message, so each client words it its own way.
 */

import {
  isAddress,
  lamports,
  singleInstructionPlan,
  type Address,
  type InstructionPlan,
  type Lamports,
  type TransactionSigner,
} from '@solana/kit';
import { getTransferSolInstruction } from '@solana-program/system';
import { parseSolAmount } from './amount';

/** A SOL transfer: the recipient's address and the amount in lamports. */
export interface SolTransfer {
  readonly destination: Address;
  readonly amount: Lamports;
}

/**
 * Reads the transfer from the recipient and amount a user typed. Returns null
 * if either one is invalid.
 */
export function parseSolTransfer(
  recipient: string,
  amountText: string,
): SolTransfer | null {
  const destination = recipient.trim();
  const amount = parseSolAmount(amountText);
  return isAddress(destination) && amount !== null
    ? { destination, amount }
    : null;
}

/**
 * Builds the instruction that sends `transfer` from `owner`, who signs it.
 */
export function solTransferInstructionPlan(
  owner: TransactionSigner,
  { destination, amount }: SolTransfer,
): InstructionPlan {
  return singleInstructionPlan(
    getTransferSolInstruction({ source: owner, destination, amount }),
  );
}

/**
 * Solana's fee for one signature. A transfer has one signature, so this is its
 * fee whenever the RPC's own fee isn't known yet.
 */
export const FEE_PER_SIGNATURE = lamports(5000n);

/**
 * What a client knows from the network when it checks a transfer. A value is
 * missing while it is still loading.
 */
export interface SolTransferFacts {
  readonly balance?: Lamports;
  readonly fee?: Lamports;
  readonly rentExemptMinimum?: Lamports;
  readonly recipientBalance?: Lamports;
}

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

/**
 * Why a real network would refuse a transfer:
 * - `insufficient-funds`: the balance can't cover the amount and the fee.
 * - `sender-below-minimum`: the sender would be left with some SOL, but less
 *   than `minimum`. Sending `sendAll` instead would empty the account; it is
 *   missing for a transfer to the sender itself, which never empties it.
 * - `recipient-below-minimum`: the recipient would end with some SOL, but
 *   less than `minimum`. `smallestAmount` is the least it must receive, which
 *   is all of `minimum` for an empty account.
 */
export type SolTransferRefusal =
  | Readonly<{ reason: 'insufficient-funds' }>
  | Readonly<{
      reason: 'sender-below-minimum';
      minimum: Lamports;
      sendAll?: Lamports;
    }>
  | Readonly<{
      reason: 'recipient-below-minimum';
      minimum: Lamports;
      smallestAmount: Lamports;
    }>;

/**
 * Checks whether a real network would accept `transfer` from the address
 * `sender`. Returns why it would be refused, or null if it would go through.
 * Until the fee loads, the check uses `FEE_PER_SIGNATURE`. Until a balance or
 * the minimum loads, the checks that need it are skipped; see
 * `solRecipientUnchecked`.
 */
export function solTransferRefusal(
  sender: Address,
  transfer: SolTransfer,
  {
    balance,
    fee = FEE_PER_SIGNATURE,
    rentExemptMinimum,
    recipientBalance,
  }: SolTransferFacts,
): SolTransferRefusal | null {
  const { amount, destination } = transfer;
  if (balance !== undefined && amount + fee > balance)
    return { reason: 'insufficient-funds' };

  if (rentExemptMinimum === undefined) return null;
  // A transfer to the sender itself gives the amount straight back, so only
  // the fee leaves the account.
  const toSelf = destination === sender;
  if (balance !== undefined) {
    const left = balance - fee - (toSelf ? 0n : amount);
    if (!rentAllows(balance, left, rentExemptMinimum))
      return {
        reason: 'sender-below-minimum',
        minimum: rentExemptMinimum,
        ...(!toSelf && { sendAll: lamports(balance - fee) }),
      };
  }
  if (
    !toSelf &&
    recipientBalance !== undefined &&
    !rentAllows(recipientBalance, recipientBalance + amount, rentExemptMinimum)
  )
    return {
      reason: 'recipient-below-minimum',
      minimum: rentExemptMinimum,
      smallestAmount: lamports(rentExemptMinimum - recipientBalance),
    };
  return null;
}

/**
 * Whether `solTransferRefusal` can't tell yet if the recipient would end below
 * the minimum, because the recipient's balance is still loading. It can't
 * only when the amount is less than the minimum: a larger amount brings any
 * account to it.
 */
export function solRecipientUnchecked(
  sender: Address,
  transfer: SolTransfer,
  { rentExemptMinimum, recipientBalance }: SolTransferFacts,
): boolean {
  return (
    transfer.destination !== sender &&
    recipientBalance === undefined &&
    rentExemptMinimum !== undefined &&
    transfer.amount < rentExemptMinimum
  );
}
