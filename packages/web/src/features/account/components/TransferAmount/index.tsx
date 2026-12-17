import type { Transfer } from '@repo/core';
import { assetName, signedAmount, signedNumber } from '../../transfer-text';

interface TransferAmountProps {
  transfer: Transfer;
  /**
   * Keeps the amount on one line: the number stays whole, an asset name
   * wider than 6rem ends in "…", and the full amount shows on hover.
   */
  oneLine?: boolean;
}

/**
 * The signed amount of `transfer`, green when the account gained it
 * ("+12.5 USDC") and red when it lost it ("-0.0041 SOL").
 */
export function TransferAmount({
  transfer,
  oneLine = false,
}: TransferAmountProps) {
  const color =
    transfer.change > 0n
      ? 'text-green-700 dark:text-green-400'
      : transfer.change < 0n
        ? 'text-destructive'
        : '';
  if (!oneLine)
    return (
      <span className={`wrap-anywhere ${color}`}>{signedAmount(transfer)}</span>
    );
  return (
    <span
      className={`whitespace-nowrap ${color}`}
      title={signedAmount(transfer)}
    >
      {signedNumber(transfer)}{' '}
      <span className="inline-block max-w-24 truncate align-bottom">
        {assetName(transfer)}
      </span>
    </span>
  );
}
