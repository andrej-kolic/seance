import type { Lamports } from '@solana/kit';
import { FieldDescription } from '@repo/ui';
import { formatSol } from '../../../utils/amount';

interface TransferFeeProps {
  fee: Lamports | undefined;
  isError: boolean;
}

export function TransferFee({ fee, isError }: TransferFeeProps) {
  if (isError)
    return (
      <FieldDescription>Could not estimate the network fee.</FieldDescription>
    );
  return (
    <FieldDescription>
      Network fee: {fee === undefined ? 'Loading…' : formatSol(fee)}
    </FieldDescription>
  );
}
