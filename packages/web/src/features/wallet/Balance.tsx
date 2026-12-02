import React from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { decimalFixedPointToString, lamportsToSol } from '@solana/kit';
import { balanceQueryOptions } from './queries';
import { useWalletClient } from './WalletClientProvider';

type BalanceProps = { address: string };

// A failed load shows BalanceBoundary's message; its "Try again" loads again.
export function Balance({ address }: BalanceProps): React.JSX.Element {
  const { network, rpcUrl } = useWalletClient();
  const { data: lamports } = useSuspenseQuery(
    balanceQueryOptions(network, rpcUrl, address),
  );
  return (
    <>
      {decimalFixedPointToString(lamportsToSol(lamports))} SOL ({network})
    </>
  );
}
