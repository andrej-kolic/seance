import type { Address } from '@solana/kit';
import {
  tokenTransferRefusal,
  solTransferRefusal,
  type TokenHolding,
  type TokenTransfer,
  type TokenTransferFacts,
  type SolTransfer,
  type SolTransferFacts,
} from '@repo/core';
import { formatSol } from '../../utils/amount';

/**
 * How long the fields must stay unchanged before the form asks the RPC about
 * them. With this pause, typing an amount sends one request, not one per key.
 */
export const TYPING_PAUSE_MS = 300;

/**
 * Returns the message for the form that says why a real network would refuse
 * `transfer` from the address `sender` or the SOL would be lost, such as
 * "Not enough SOL for this amount and the network fee.", or null if it
 * would go through (see `solTransferRefusal` in @repo/core).
 */
export function solTransferRefusalMessage(
  sender: Address,
  transfer: SolTransfer,
  facts: SolTransferFacts,
): string | null {
  const refusal = solTransferRefusal(sender, transfer, facts);
  switch (refusal?.reason) {
    case undefined:
      return null;
    case 'recipient-not-wallet':
      return "This address is not a wallet, such as a token or a program: SOL sent to it could be lost for good. Paste the wallet's address.";
    case 'insufficient-funds':
      return 'Not enough SOL for this amount and the network fee.';
    case 'sender-below-minimum':
      return refusal.sendAll === undefined
        ? `Leave at least ${formatSol(refusal.minimum)} in the account.`
        : `Leave at least ${formatSol(refusal.minimum)} in the account, or send all of it (${formatSol(refusal.sendAll)}).`;
    case 'recipient-below-minimum':
      // An empty account needs all of the minimum.
      return refusal.smallestAmount === refusal.minimum
        ? `The recipient's account is empty: send at least ${formatSol(refusal.minimum)} to open it.`
        : `The recipient's account holds less than ${formatSol(refusal.minimum)}: send at least ${formatSol(refusal.smallestAmount)}.`;
  }
}

/**
 * Returns the message for the form that says why the network would refuse
 * `transfer` of `holding`'s token, the tokens would be lost or the send would
 * do nothing, such as "The account holds less of this token than the
 * amount.", or null if it would go through (see `tokenTransferRefusal` in
 * @repo/core).
 */
export function tokenTransferRefusalMessage(
  holding: TokenHolding,
  transfer: TokenTransfer,
  facts: TokenTransferFacts,
): string | null {
  const refusal = tokenTransferRefusal(holding, transfer, facts);
  switch (refusal?.reason) {
    case undefined:
      return null;
    case 'recipient-is-source':
      return 'This is your own address: the tokens would stay where they are.';
    case 'recipient-not-wallet':
      return "This address is not a wallet, such as a token account or a program: no one could use tokens sent to it. Paste the wallet's address.";
    case 'insufficient-tokens':
      return 'The account holds less of this token than the amount.';
    case 'insufficient-sol':
      return `Not enough SOL to pay ${formatSol(refusal.cost)} for this send.`;
    case 'sender-below-minimum':
      return `Paying ${formatSol(refusal.cost)} for this send would leave less than ${formatSol(refusal.minimum)} in the account.`;
  }
}
