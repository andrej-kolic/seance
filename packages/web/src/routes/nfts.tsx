/**
 * NFT page route (`/nfts`). No loader: the NFTs need the account a wallet
 * connects in the browser, so the page loads them. `nfts.lazy.tsx` imports
 * its component from `src/pages/`, so it loads in its own file.
 */

import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/nfts')();
