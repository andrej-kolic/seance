import React from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import type { Address } from '@solana/kit';
import { formatSol } from '../../../utils/amount';
import { walletQueries } from '@repo/core';
import { useWalletClient } from '../../../lib/wallet/hooks/use-wallet-client';

interface BalanceProps {
  address: Address;
}

// Shows the account's balance in SOL and the network it is on, such as
// "1.5 SOL (devnet)". While the balance loads, the component suspends, and
// when loading fails, it throws, so it needs a Suspense boundary and an error
// boundary around it.
export function Balance({ address }: BalanceProps): React.JSX.Element {
  const { network, rpcUrl } = useWalletClient();
  const { data: lamports } = useSuspenseQuery(
    walletQueries.balance(network, rpcUrl, address),
  );
  return (
    <>
      {formatSol(lamports)} ({network})
    </>
  );
}
