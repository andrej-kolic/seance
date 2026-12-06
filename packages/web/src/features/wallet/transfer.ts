import {
  solTransferRefusal,
  type SolTransfer,
  type SolTransferFacts,
} from '@repo/core';
import { formatSol } from './amount';

/**
 * How long the fields must stay unchanged before the form asks the RPC about
 * them. With this pause, typing an amount sends one request, not one per key.
 */
export const TYPING_PAUSE_MS = 300;

/**
 * Checks whether a real network would accept `transfer` from the address
 * `sender` (see `solTransferRefusal` in @repo/core). Returns a message for the
 * form that says why it would be refused, or null if it would go through.
 */
export function solTransferProblem(
  sender: string,
  transfer: SolTransfer,
  facts: SolTransferFacts,
): string | null {
  const refusal = solTransferRefusal(sender, transfer, facts);
  switch (refusal?.reason) {
    case undefined:
      return null;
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
