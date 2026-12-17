/**
 * Tokens page (`/tokens`): every token the wallet connected in the header
 * holds, on the network picked there, as a table. The dashboard's "View all"
 * opens it.
 */

import { Suspense } from 'react';
import {
  useConnectedWallet,
  useWalletStatus,
} from '@solana/kit-plugin-wallet/react';
import { LoadBoundary } from '../../components/LoadBoundary';
import { TokenTable } from '../../features/account/components/TokenTable';
import { TokensSkeleton } from '../../features/account/components/TokensSkeleton';
import { useWalletClient } from '../../lib/wallet/hooks/use-wallet-client';

export function TokensPage() {
  const walletClient = useWalletClient();
  const status = useWalletStatus(walletClient);
  const connected = useConnectedWallet(walletClient);

  return (
    <section
      className="mx-auto max-w-2xl space-y-4"
      aria-label="Tokens"
      data-testid="tokens-page"
    >
      <h1>Tokens</h1>
      {/* The header's wallet menu shows the wait for a saved wallet. */}
      {status === 'pending' || status === 'reconnecting' ? null : !connected ? (
        <p>Connect a wallet with the Connect button at the top of the page.</p>
      ) : (
        <LoadBoundary
          message="Could not load the tokens"
          resetKeys={[connected.account.address]}
        >
          <Suspense fallback={<TokensSkeleton header />}>
            <TokenTable account={connected.account} />
          </Suspense>
        </LoadBoundary>
      )}
    </section>
  );
}
