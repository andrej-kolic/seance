/**
 * The fake RPC's NFTs: `getAssetsByOwner`, which `createHandlers` adds to the
 * fake Solana RPC's methods. On a network where `hasNfts` is false, testnet,
 * it replies "Method not found", as the real testnet does.
 *
 * Every account holds the 30 sample NFTs below until a test gives it others
 * with `resetNfts`: more than one page, so a client shows its "Load more".
 */

import {
  getBase58Decoder,
  SOLANA_ERROR__JSON_RPC__METHOD_NOT_FOUND,
} from '@solana/kit';
import * as z from 'zod';
import {
  jsonRpcError,
  rpcMethod,
  type RpcMethods,
} from '../solana/mocks/json-rpc';
import { hasNfts } from './nft';

/**
 * An NFT the fake RPC lists; without `image`, the asset has none:
 *
 * ```ts
 * {
 *   name: 'Airdrop Pass',
 *   attributes: [{ trait_type: 'Amount', value: '$1,000' }],
 * }
 * ```
 */
export interface FakeNft {
  readonly name: string;
  readonly image?: string;
  readonly collection?: string;
  readonly compressed?: boolean;
  readonly attributes?: readonly {
    readonly trait_type: string;
    readonly value: string;
  }[];
}

// A square of one color, as an image the page may load: CSP allows `data:`.
function colorImage(color: string): string {
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1" fill="${color}"/></svg>`,
  )}`;
}

// 26 more ghosts after the four samples, so the samples fill more than one
// page of 24: "Séance Ghost #3" … "Séance Ghost #28", each its own color.
const MORE_GHOSTS: readonly FakeNft[] = Array.from({ length: 26 }, (_, i) => ({
  name: `Séance Ghost #${i + 3}`,
  image: colorImage(`hsl(${(i * 37) % 360} 60% 45%)`),
  collection: 'Séance Ghosts',
}));

const SAMPLE_NFTS: readonly FakeNft[] = [
  {
    name: 'Séance Ghost #1',
    image: colorImage('#7c3aed'),
    collection: 'Séance Ghosts',
  },
  {
    name: 'Séance Ghost #2',
    image: colorImage('#0d9488'),
    collection: 'Séance Ghosts',
    compressed: true,
  },
  // An image on a host the page may not load, so it shows a placeholder.
  { name: 'Candle', image: 'https://i.ibb.co/candle.png' },
  {
    name: 'Airdrop Pass',
    image: colorImage('#facc15'),
    compressed: true,
    attributes: [{ trait_type: 'Amount', value: '2500 JUP ($1473.84)' }],
  },
  ...MORE_GHOSTS,
];

let nfts: Readonly<Record<string, readonly FakeNft[]>> = {};

/**
 * Gives each address in `accounts` its NFTs, in the order listed; every other
 * address holds the 30 samples: a ghost, a compressed ghost, "Candle" with an
 * image the page may not load, the spam "Airdrop Pass", then "Séance Ghost
 * #3" to "#28".
 * `resetNfts({ [address]: [] })` leaves one with none. Tests call it with no
 * argument before each test to put back the samples.
 */
export function resetNfts(
  accounts: Readonly<Record<string, readonly FakeNft[]>> = {},
): void {
  nfts = accounts;
}

// A fixed asset address for each place in the list, so a test can find it.
function assetId(index: number): string {
  return getBase58Decoder().decode(new Uint8Array(32).fill(index + 1));
}

// The asset as DAS returns it; see the example in ./dto.ts.
function toDasAsset(nft: FakeNft, index: number) {
  return {
    id: assetId(index),
    interface: 'V1_NFT',
    content: {
      metadata: { name: nft.name, attributes: nft.attributes ?? [] },
      links: nft.image === undefined ? {} : { image: nft.image },
      files: [],
    },
    grouping:
      nft.collection === undefined
        ? []
        : [
            {
              group_key: 'collection',
              group_value: assetId(100),
              collection_metadata: { name: nft.collection },
            },
          ],
    compression: { compressed: nft.compressed ?? false },
  };
}

/** The fake RPC's methods for NFTs. */
export const NFT_METHODS = {
  getAssetsByOwner: rpcMethod(
    // DAS takes one named object as its params, not a list.
    z.looseObject({
      ownerAddress: z.string(),
      page: z.int().min(1).default(1),
      limit: z.int().min(1).max(1000).default(1000),
    }),
    (network, { ownerAddress, page, limit }) => {
      if (!hasNfts(network))
        return jsonRpcError(
          SOLANA_ERROR__JSON_RPC__METHOD_NOT_FOUND,
          'Method not found',
        );
      const all = (nfts[ownerAddress] ?? SAMPLE_NFTS).map(toDasAsset);
      const items = all.slice((page - 1) * limit, page * limit);
      return { total: items.length, limit, page, items };
    },
  ),
} satisfies RpcMethods;
