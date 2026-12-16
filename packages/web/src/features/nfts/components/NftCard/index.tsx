import { explorerAddressUrl, type Nft } from '@repo/core';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';

interface NftCardProps {
  nft: Nft;
}

// One NFT: its image, or "No image" when core found none safe to load; its
// name, linked to Explorer; its collection; and "Likely spam" when core
// flagged it. An NFT with no name shows "Unnamed".
export function NftCard({ nft }: NftCardProps) {
  const { network } = useWalletClient().connection;
  const { id, name, image, collection, likelySpam } = nft;

  return (
    <li className="flex flex-col gap-1 text-sm wrap-anywhere">
      {image ? (
        // The name below says what it shows, so the image needs no alt text.
        // No referrer: the image's host doesn't learn which page loaded it.
        <img
          className="aspect-square w-full rounded-2xl object-cover"
          src={image}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
        />
      ) : (
        <div className="grid aspect-square w-full place-items-center rounded-2xl bg-muted text-muted-foreground">
          No image
        </div>
      )}
      <a
        href={explorerAddressUrl(network, id)}
        title={id}
        target="_blank"
        rel="noopener noreferrer"
      >
        {name || 'Unnamed'}
      </a>
      {collection && (
        <span className="text-muted-foreground">{collection}</span>
      )}
      {likelySpam && <span className="text-destructive">Likely spam</span>}
    </li>
  );
}
