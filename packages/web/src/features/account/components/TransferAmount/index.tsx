import type { Transfer } from '@repo/core';
import { signedAmount } from '../../transfer-text';

interface TransferAmountProps {
  transfer: Transfer;
}

/**
 * The signed amount of `transfer`, green when the account gained it
 * ("+12.5 USDC") and red when it lost it ("-0.0041 SOL").
 */
export function TransferAmount({ transfer }: TransferAmountProps) {
  const color =
    transfer.change > 0n
      ? 'text-green-700 dark:text-green-400'
      : transfer.change < 0n
        ? 'text-destructive'
        : '';
  return (
    <span className={`wrap-anywhere ${color}`}>{signedAmount(transfer)}</span>
  );
}
