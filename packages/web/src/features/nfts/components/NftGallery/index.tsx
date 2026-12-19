import { useState } from 'react';
import { useSuspenseInfiniteQuery } from '@tanstack/react-query';
import type { Address } from '@solana/kit';
import { nftQueries, type Nft } from '@repo/core';
import { Button, Checkbox } from '@repo/ui';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';
import { NFT_GRID_CLASS } from '../../nft-grid';
import { NftCard } from '../NftCard';
import { NftCardSkeletons } from '../NftCardSkeletons';

// An NFT the account receives while the next page loads pushes the RPC's
// pages along by one, so the same NFT can end one page and start the next;
// each shows once.
function uniqueById(nfts: readonly Nft[]) {
  return [...new Map(nfts.map((nft) => [nft.id, nft])).values()];
}

interface NftGalleryProps {
  address: Address;
}

// Shows the NFTs `address` holds as a grid of cards, 24 at first, and a
// "Load more" button that adds the next 24 while there may be more. NFTs that
// look like spam stay hidden until "Show hidden" is ticked; the checkbox says
// how many of those loaded so far it hides. While more load, grey cards fill
// the grid below the last one. While the first page loads, the component
// suspends, and when it fails, it throws, so it needs a Suspense
// boundary and an error boundary around it.
export function NftGallery({ address }: NftGalleryProps) {
  const { connection } = useWalletClient();
  const [showHidden, setShowHidden] = useState(false);
  const {
    data,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
  } = useSuspenseInfiniteQuery(nftQueries.list(connection, address));

  const nfts = uniqueById(data.pages.flatMap((page) => page.nfts));
  const hiddenCount = nfts.filter(({ likelySpam }) => likelySpam).length;
  const shown = showHidden
    ? nfts
    : nfts.filter(({ likelySpam }) => !likelySpam);

  if (nfts.length === 0) return <p>No NFTs yet.</p>;

  return (
    <div className="space-y-4">
      <label className="flex items-center gap-2">
        <Checkbox checked={showHidden} onCheckedChange={setShowHidden} />
        Show hidden ({hiddenCount} likely spam)
      </label>

      {shown.length === 0 && !isFetchingNextPage ? (
        <p>Every NFT loaded so far is hidden as likely spam.</p>
      ) : (
        <ul
          className={NFT_GRID_CLASS}
          aria-label="NFTs"
          aria-busy={isFetchingNextPage}
        >
          {shown.map((nft) => (
            <NftCard key={nft.id} nft={nft} />
          ))}
          {isFetchingNextPage && <NftCardSkeletons />}
        </ul>
      )}

      {isFetchNextPageError && <p role="alert">Could not load more NFTs.</p>}
      {/* The RPC doesn't say how many NFTs there are, so a full last page
          shows the button, and when the page after it is empty, the button
          goes away. */}
      {hasNextPage && (
        <Button
          variant="outline"
          disabled={isFetchingNextPage}
          onClick={() => void fetchNextPage()}
        >
          {isFetchingNextPage ? 'Loading…' : 'Load more'}
        </Button>
      )}
    </div>
  );
}
