import { transferAmountToString, type Transfer } from '@repo/core';
import { shortenBase58 } from '../../utils/base58';

/**
 * The short name of what `transfer` moved: `SOL`, the token's symbol, such
 * as `USDC`, or the shortened mint of a token the app doesn't know.
 */
export function assetName(transfer: Transfer): string {
  if (!transfer.token) return 'SOL';
  return transfer.token.info?.symbol ?? shortenBase58(transfer.token.mint);
}

/**
 * What a dashboard row says `transfer` did: "To 2GE1…Pyd9", "From 8DfH…m8hU",
 * short enough for one line in the card, whose badge and signed amount show
 * the direction; "Sent SOL" when no other account is known, and
 * "Transaction" for anything but a plain transfer or while it loads
 * (`undefined`).
 */
export function transferTitle(transfer: Transfer | null | undefined): string {
  if (!transfer || transfer.kind === 'other') return 'Transaction';
  const { kind, counterparty } = transfer;
  if (counterparty === null)
    return `${kind === 'sent' ? 'Sent' : 'Received'} ${assetName(transfer)}`;
  return kind === 'sent'
    ? `To ${shortenBase58(counterparty)}`
    : `From ${shortenBase58(counterparty)}`;
}

/**
 * What the table's Transaction column says `transfer` did: "Sent SOL",
 * "Received USDC", or "Transaction".
 */
export function transferAction(transfer: Transfer | null | undefined): string {
  if (!transfer || transfer.kind === 'other') return 'Transaction';
  return `${transfer.kind === 'sent' ? 'Sent' : 'Received'} ${assetName(transfer)}`;
}

/**
 * The amount of `transfer` with its sign and asset: "+12.5 USDC" received,
 * "-0.0041 SOL" sent, "-0.000005 SOL" for a transaction that only cost its
 * fee, and "0 SOL" for one that changed nothing.
 */
export function signedAmount(transfer: Transfer): string {
  return `${signedNumber(transfer)} ${assetName(transfer)}`;
}

/**
 * The amount of `transfer` with its sign but without its asset: "+12.5",
 * "-0.0041", or "0".
 */
export function signedNumber(transfer: Transfer): string {
  const sign = transfer.change > 0n ? '+' : transfer.change < 0n ? '-' : '';
  return `${sign}${transferAmountToString(transfer)}`;
}
