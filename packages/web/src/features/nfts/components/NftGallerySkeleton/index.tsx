import { Skeleton } from '@repo/ui';
import { NFT_GRID_CLASS } from '../../nft-grid';
import { NftCardSkeletons } from '../NftCardSkeletons';

/**
 * What `NftGallery` shows while its first NFTs load: a bar where "Show
 * hidden" goes and 12 grey cards in the same grid. Screen readers hear
 * "Loading NFTs".
 */
export function NftGallerySkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-5 w-48" />
      <ul className={NFT_GRID_CLASS} aria-label="Loading NFTs" aria-busy>
        <NftCardSkeletons />
      </ul>
    </div>
  );
}
