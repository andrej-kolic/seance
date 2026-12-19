import { explorerAddressUrl, type Nft } from '@repo/core';
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from '@repo/ui/shadcn/card';
import { ImageOff } from 'lucide-react';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';

interface NftCardProps {
  nft: Nft;
}

// One NFT on a card: its image across the top, or "No image" when core found
// none safe to load, with a "Likely spam" badge on it when core flagged it;
// below it the name and its collection. An NFT with no name shows "Unnamed".
// The whole card links to the NFT on Explorer, and on hover its image zooms
// in. Every card is as tall as the others: the badge sits on the image, the
// name keeps to one line, and the collection's line stays when the NFT
// belongs to none.
export function NftCard({ nft }: NftCardProps) {
  const { network } = useWalletClient().connection;
  const { id, name, image, collection, likelySpam } = nft;
  const shownName = name || 'Unnamed';

  return (
    <li>
      <Card
        size="sm"
        className="relative h-full rounded-2xl pt-0 transition-shadow hover:shadow-xl dark:shadow-lg dark:shadow-white/8 hover:ring-foreground/20 has-focus-visible:ring-2 has-focus-visible:ring-ring"
      >
        {image ? (
          // The frame clips the image as it zooms in on hover, so it never
          // covers the name below.
          <div className="aspect-square w-full overflow-hidden bg-muted">
            {/* The name below says what it shows, so the image needs no alt
                text. No referrer: the image's host doesn't learn which page
                loaded it. */}
            <img
              className="size-full object-cover transition-transform duration-300 ease-out group-hover/card:scale-110 motion-reduce:transition-none"
              src={image}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
            />
          </div>
        ) : (
          <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 bg-muted text-muted-foreground">
            <ImageOff />
            No image
          </div>
        )}
        {likelySpam && (
          <span className="absolute top-2 left-2 rounded-full bg-destructive px-2 py-0.5 text-xs font-medium text-white shadow">
            Likely spam
          </span>
        )}
        <CardContent className="flex flex-col gap-1">
          <CardTitle className="truncate">
            {/* Stretched over the card, so a click anywhere on it opens the
                NFT, while the link's text stays the name alone. The tooltip
                shows a name cut short, and the NFT's address. */}
            <a
              className="no-underline outline-none after:absolute after:inset-0 hover:underline"
              href={explorerAddressUrl(network, id)}
              title={`${shownName}\n${id}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {shownName}
            </a>
          </CardTitle>
          <CardDescription className="min-h-lh truncate">
            {collection}
          </CardDescription>
        </CardContent>
      </Card>
    </li>
  );
}
