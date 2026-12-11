import React from 'react';
import type { Lamports } from '@solana/kit';
import { formatSol } from '../../../utils/amount';

interface TransferFeeProps {
  fee: Lamports | undefined;
  isError: boolean;
}

export function TransferFee({
  fee,
  isError,
}: TransferFeeProps): React.JSX.Element {
  if (isError) return <p>Could not estimate the network fee.</p>;
  return <p>Network fee: {fee === undefined ? 'Loading…' : formatSol(fee)}</p>;
}
