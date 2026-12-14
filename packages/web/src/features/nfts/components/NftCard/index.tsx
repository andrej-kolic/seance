import { explorerAddressUrl, type Nft } from '@repo/core';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';
import './styles.css';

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
    <li className="NftCard">
      {image ? (
        // The name below says what it shows, so the image needs no alt text.
        // No referrer: the image's host doesn't learn which page loaded it.
        <img
          className="NftCard__image"
          src={image}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
        />
      ) : (
        <div className="NftCard__image NftCard__image--none">No image</div>
      )}
      <a
        href={explorerAddressUrl(network, id)}
        title={id}
        target="_blank"
        rel="noopener noreferrer"
      >
        {name || 'Unnamed'}
      </a>
      {collection && <span className="NftCard__collection">{collection}</span>}
      {likelySpam && <span className="NftCard__spam">Likely spam</span>}
    </li>
  );
}
