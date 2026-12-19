/**
 * NFT page (`/nfts`): shows the NFTs of the wallet connected in the header,
 * on the network picked there, 24 at a time, with likely spam hidden
 * until "Show hidden" is ticked. Testnet has no NFT API, so there it asks
 * for devnet or mainnet.
 */

import { Suspense } from 'react';
import {
  useConnectedWallet,
  useWalletStatus,
} from '@solana/kit-plugin-wallet/react';
import { hasNfts } from '@repo/core';
import { LoadBoundary } from '../../components/LoadBoundary';
import { NftGallery } from '../../features/nfts/components/NftGallery';
import { NftGallerySkeleton } from '../../features/nfts/components/NftGallerySkeleton';
import { accountAddress } from '../../lib/wallet/client';
import { useWalletClient } from '../../lib/wallet/hooks/use-wallet-client';

export function NftsPage() {
  const walletClient = useWalletClient();
  const status = useWalletStatus(walletClient);
  const connected = useConnectedWallet(walletClient);
  const { network } = walletClient.connection;

  return (
    <section className="space-y-4" aria-label="NFTs" data-testid="nfts-page">
      <h1>NFTs</h1>
      {/* The header's wallet menu shows the wait for a saved wallet. */}
      {status === 'pending' || status === 'reconnecting' ? null : !connected ? (
        <p>Connect a wallet with the Connect button at the top of the page.</p>
      ) : hasNfts(network) ? (
        <LoadBoundary
          message="Could not load the NFTs"
          resetKeys={[connected.account.address]}
        >
          <Suspense fallback={<NftGallerySkeleton />}>
            {/* Keyed, so another account starts with its spam hidden. A
                network switch needs no key: its new wallet client
                reconnects, which unmounts the gallery and this boundary. */}
            <NftGallery
              key={connected.account.address}
              address={accountAddress(connected.account)}
            />
          </Suspense>
        </LoadBoundary>
      ) : (
        <p>Switch to devnet or mainnet to see NFTs.</p>
      )}
    </section>
  );
}
