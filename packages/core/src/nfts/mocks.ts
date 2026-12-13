/**
 * The fake RPC's NFTs: `getAssetsByOwner` at each network's address where
 * `hasNfts` is true. It answers only that method and passes every other one
 * on to the wallet's fake RPC, which answers testnet's call with "Method not
 * found", as the real testnet does.
 *
 * Every account holds the four sample NFTs below until a test gives it
 * others with `resetNfts`.
 */

import {
  getBase58Decoder,
  isJsonRpcPayload,
  SOLANA_ERROR__JSON_RPC__INVALID_PARAMS,
} from '@solana/kit';
import { http, HttpResponse } from 'msw';
import * as z from 'zod';
import { SOLANA_NETWORKS, type RpcUrls } from '../wallet/networks';
import { hasNfts } from './nft';

/** The RPC methods the fake answers for NFTs. */
export const NFT_RPC_METHODS: readonly string[] = ['getAssetsByOwner'];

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
];

let nfts: Readonly<Record<string, readonly FakeNft[]>> = {};

/**
 * Gives each address in `accounts` its NFTs, in the order listed; every other
 * address holds the four samples: a ghost, a compressed ghost, "Candle" with
 * an image the page may not load, and the spam "Airdrop Pass".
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

const paramsSchema = z.looseObject({
  ownerAddress: z.string(),
  page: z.int().min(1).default(1),
  limit: z.int().min(1).max(1000).default(1000),
});

/** The fake `getAssetsByOwner` at each address in `rpcUrls`. */
export function nftHandlers(rpcUrls: RpcUrls) {
  return SOLANA_NETWORKS.filter(hasNfts).flatMap((network) => {
    const rpcUrl = rpcUrls[network];
    return rpcUrl === undefined ? [] : [assetsHandler(rpcUrl)];
  });
}

function assetsHandler(rpcUrl: string) {
  return http.post(rpcUrl, async ({ request }) => {
    const body: unknown = await request
      .clone()
      .json()
      .catch(() => undefined);
    if (!isJsonRpcPayload(body) || body.method !== 'getAssetsByOwner') {
      return undefined;
    }
    const id =
      'id' in body &&
      (typeof body.id === 'string' || typeof body.id === 'number')
        ? body.id
        : null;
    const parsed = paramsSchema.safeParse(body.params);
    if (!parsed.success) {
      return HttpResponse.json({
        jsonrpc: '2.0',
        id,
        error: {
          code: SOLANA_ERROR__JSON_RPC__INVALID_PARAMS,
          message: 'Invalid params',
        },
      });
    }
    const { ownerAddress, page, limit } = parsed.data;
    const all = (nfts[ownerAddress] ?? SAMPLE_NFTS).map(toDasAsset);
    const items = all.slice((page - 1) * limit, page * limit);
    return HttpResponse.json({
      jsonrpc: '2.0',
      id,
      result: { total: items.length, limit, page, items },
    });
  });
}
