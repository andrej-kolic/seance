import { useState, useTransition } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import type { Address } from '@solana/kit';
import { nftQueries } from '@repo/core';
import {
  Button,
  Checkbox,
  Pagination,
  PaginationContent,
  PaginationItem,
} from '@repo/ui';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';
import { NftCard } from '../NftCard';

interface NftGalleryProps {
  address: Address;
}

// Shows one page of the NFTs `address` holds as a grid of cards, with
// Previous and Next buttons. NFTs that look like spam stay hidden until "Show
// hidden" is ticked; the checkbox says how many the page hides. A page change
// runs in a transition, so the last page stays on screen while the next one
// loads. While the first page loads, the component suspends, and when loading
// fails, it throws, so it needs a Suspense boundary and an error boundary
// around it.
export function NftGallery({ address }: NftGalleryProps) {
  const { connection } = useWalletClient();
  const [page, setPage] = useState(1);
  const [showHidden, setShowHidden] = useState(false);
  const [isTurning, startTurning] = useTransition();
  const { data } = useSuspenseQuery(nftQueries.page(connection, address, page));

  const hiddenCount = data.nfts.filter(({ likelySpam }) => likelySpam).length;
  const shown = showHidden
    ? data.nfts
    : data.nfts.filter(({ likelySpam }) => !likelySpam);
  const turnTo = (next: number) => startTurning(() => setPage(next));

  if (page === 1 && data.nfts.length === 0) return <p>No NFTs yet.</p>;

  return (
    <div className="space-y-4">
      <label className="flex items-center gap-2">
        <Checkbox checked={showHidden} onCheckedChange={setShowHidden} />
        Show hidden ({hiddenCount} likely spam on this page)
      </label>

      {/* The RPC doesn't say how many NFTs there are, so a full last page
          enables Next, and the page after it is empty. */}
      {data.nfts.length === 0 ? (
        <p>No more NFTs.</p>
      ) : shown.length === 0 ? (
        <p>Every NFT on this page is hidden as likely spam.</p>
      ) : (
        <ul
          className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-4 aria-busy:opacity-50"
          aria-label="NFTs"
          aria-busy={isTurning}
        >
          {shown.map((nft) => (
            <NftCard key={nft.id} nft={nft} />
          ))}
        </ul>
      )}

      {/* Buttons, not the stock PaginationPrevious and PaginationNext: those
          are links, and an NFT page has no address of its own. */}
      <Pagination aria-label="NFT pages">
        <PaginationContent>
          <PaginationItem>
            <Button
              variant="ghost"
              disabled={page === 1 || isTurning}
              onClick={() => turnTo(page - 1)}
            >
              <ChevronLeft data-icon="inline-start" />
              Previous
            </Button>
          </PaginationItem>
          <PaginationItem className="px-3 text-sm text-muted-foreground">
            Page {page}
          </PaginationItem>
          <PaginationItem>
            <Button
              variant="ghost"
              disabled={!data.hasNextPage || isTurning}
              onClick={() => turnTo(page + 1)}
            >
              Next
              <ChevronRight data-icon="inline-end" />
            </Button>
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
}
