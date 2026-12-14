import { useSuspenseQuery } from '@tanstack/react-query';
import type { Address } from '@solana/kit';
import { formatSol } from '../../../utils/amount';
import { accountQueries } from '@repo/core';
import { useWalletClient } from '../../../lib/wallet/hooks/use-wallet-client';

interface BalanceProps {
  address: Address;
}

// Shows the account's balance in SOL and the network it is on, such as
// "1.5 SOL (devnet)". While the balance loads, the component suspends, and
// when loading fails, it throws, so it needs a Suspense boundary and an error
// boundary around it.
export function Balance({ address }: BalanceProps) {
  const { connection } = useWalletClient();
  const { data: lamports } = useSuspenseQuery(
    accountQueries.balance(connection, address),
  );
  return (
    <>
      {formatSol(lamports)} ({connection.network})
    </>
  );
}
