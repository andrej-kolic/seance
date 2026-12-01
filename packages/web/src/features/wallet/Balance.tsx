import React from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { decimalFixedPointToString, lamportsToSol } from '@solana/kit';
import { balanceQueryOptions } from './queries';

type BalanceProps = { address: string };

// A failed load shows the route's error screen; its "Try again" loads again.
export function Balance({ address }: BalanceProps): React.JSX.Element {
  const { data: lamports } = useSuspenseQuery(balanceQueryOptions(address));
  return <>{decimalFixedPointToString(lamportsToSol(lamports))} SOL (devnet)</>;
}
