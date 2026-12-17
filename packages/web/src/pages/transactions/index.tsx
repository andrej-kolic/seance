/**
 * Transactions page (`/transactions`): every transaction of the wallet
 * connected in the header, on the network picked there, as a table, 5 at a
 * time with "Load more". The dashboard's "View all" opens it.
 */

import { Suspense } from 'react';
import {
  useConnectedWallet,
  useWalletStatus,
} from '@solana/kit-plugin-wallet/react';
import { LoadBoundary } from '../../components/LoadBoundary';
import { TransactionTable } from '../../features/account/components/TransactionTable';
import { TransactionTableSkeleton } from '../../features/account/components/TransactionTableSkeleton';
import { accountAddress } from '../../lib/wallet/client';
import { useWalletClient } from '../../lib/wallet/hooks/use-wallet-client';

export function TransactionsPage() {
  const walletClient = useWalletClient();
  const status = useWalletStatus(walletClient);
  const connected = useConnectedWallet(walletClient);

  return (
    <section
      className="space-y-4"
      aria-label="Transactions"
      data-testid="transactions-page"
    >
      <h1>Transactions</h1>
      {/* The header's wallet menu shows the wait for a saved wallet. */}
      {status === 'pending' || status === 'reconnecting' ? null : !connected ? (
        <p>Connect a wallet with the Connect button at the top of the page.</p>
      ) : (
        <LoadBoundary
          message="Could not load the transactions"
          resetKeys={[connected.account.address]}
        >
          <Suspense fallback={<TransactionTableSkeleton />}>
            <TransactionTable address={accountAddress(connected.account)} />
          </Suspense>
        </LoadBoundary>
      )}
    </section>
  );
}
