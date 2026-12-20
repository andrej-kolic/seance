import { Skeleton } from '@repo/ui';
import { Card, CardContent } from '@repo/ui/shadcn/card';

// 12 fills whole rows at 2, 3 and 4 columns.
const CARDS = Array.from({ length: 12 }, (_, card) => card);

/**
 * 12 grey cards of an `NftCard`'s shape, as list items for the NFT grid: a
 * square for the image and bars for the name and collection. Screen readers
 * skip them; the list they are in says it is busy.
 */
export function NftCardSkeletons() {
  return CARDS.map((card) => (
    <li key={card} aria-hidden>
      <Card size="sm" className="h-full rounded-2xl pt-0">
        <Skeleton className="aspect-square w-full rounded-none" />
        <CardContent className="flex flex-col gap-2">
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </CardContent>
      </Card>
    </li>
  ));
}
