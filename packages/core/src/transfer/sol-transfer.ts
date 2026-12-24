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
import { FEE_PER_SIGNATURE, rentAllows } from '../solana/rules';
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
 * What the network says about the recipient of a SOL transfer:
 * - `balance`: the SOL it holds, 0 for an address with no account.
 * - `isWallet`: the address is a wallet, or holds nothing yet. False for an
 *   account that a program owns or that stores data, such as a token's mint,
 *   a token account or a program: only that program can move SOL sent to it.
 * - `isUnused`: the address holds no SOL and has no transactions, as a
 *   mistyped address does. A send to it still lands, and no one can use the
 *   SOL, so a client asks the user to check the address first.
 */
export interface SolRecipient {
  readonly balance: Lamports;
  readonly isWallet: boolean;
  readonly isUnused: boolean;
}

/**
 * What a client knows from the network when it checks a transfer. A value is
 * missing while it is still loading.
 */
export interface SolTransferFacts {
  readonly balance?: Lamports;
  readonly fee?: Lamports;
  readonly rentExemptMinimum?: Lamports;
  readonly recipient?: SolRecipient;
}

/**
 * Why a transfer would be refused, or would lose the SOL:
 * - `recipient-not-wallet`: the recipient is not a wallet (see
 *   `SolRecipient`). A real network accepts the send, so nothing else would
 *   stop it.
 * - `insufficient-funds`: the balance can't cover the amount and the fee.
 * - `sender-below-minimum`: the sender would be left with some SOL, but less
 *   than `minimum`. Sending `sendAll` instead would empty the account; it is
 *   missing for a transfer to the sender itself, which never empties it.
 * - `recipient-below-minimum`: the recipient would end with some SOL, but
 *   less than `minimum`. `smallestAmount` is the least it must receive, which
 *   is all of `minimum` for an empty account.
 */
export type SolTransferRefusal =
  | Readonly<{ reason: 'recipient-not-wallet' }>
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
 * Checks `transfer` from the address `sender` against what a real network
 * would do. Returns why it would be refused or lose the SOL, or null if it
 * would go through. Until the fee loads, the check uses `FEE_PER_SIGNATURE`.
 * Until a balance, the recipient check or the minimum loads, the checks that
 * need it are skipped.
 */
export function solTransferRefusal(
  sender: Address,
  transfer: SolTransfer,
  {
    balance,
    fee = FEE_PER_SIGNATURE,
    rentExemptMinimum,
    recipient,
  }: SolTransferFacts,
): SolTransferRefusal | null {
  const { amount, destination } = transfer;
  if (recipient?.isWallet === false) return { reason: 'recipient-not-wallet' };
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
    recipient !== undefined &&
    !rentAllows(
      recipient.balance,
      recipient.balance + amount,
      rentExemptMinimum,
    )
  )
    return {
      reason: 'recipient-below-minimum',
      minimum: rentExemptMinimum,
      smallestAmount: lamports(rentExemptMinimum - recipient.balance),
    };
  return null;
}
