/**
 * NFT page (`/nfts`): its component is in `pages/nfts/`, and importing it only
 * here keeps it in its own file.
 */

import { createLazyFileRoute } from '@tanstack/react-router';
import { NftsPage } from '../pages/nfts';

export const Route = createLazyFileRoute('/nfts')({
  component: NftsPage,
});
