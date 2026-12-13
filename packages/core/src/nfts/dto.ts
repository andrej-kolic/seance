/**
 * The schema of a `getAssetsByOwner` reply from the Digital Asset Standard
 * (DAS) API: the parts the app reads, as the RPC sends them.
 */

import { isAddress, type Address } from '@solana/kit';
import * as z from 'zod';

// The sender of an NFT writes its metadata, so a field of the wrong type
// becomes "missing" instead of failing the whole page.
const text = z.string().optional().catch(undefined);

const fileSchema = z.looseObject({
  uri: text,
  /** Helius only: the image on Helius's CDN. */
  cdn_uri: text,
  mime: text,
});

// A trait's name or value, such as `'Eyes'`, `3` or `true`.
const traitText = z
  .union([z.string(), z.number(), z.boolean()])
  .optional()
  .catch(undefined);

const attributeSchema = z.looseObject({
  trait_type: traitText,
  value: traitText,
});

// A list that keeps the items `item` parses and leaves out the rest, so one
// bad item can't drop the whole list: `[{ value: '$5' }, 'x']` keeps the first
// attribute, which the spam check then reads. Anything but an array gives
// undefined.
function itemsThatParse<T extends z.ZodType>(item: T) {
  return z
    .array(z.unknown())
    .transform((values) =>
      values.flatMap((value) => {
        const parsed = item.safeParse(value);
        return parsed.success ? [parsed.data] : [];
      }),
    )
    .optional()
    .catch(undefined);
}

/**
 * The parts of a DAS asset that the app reads; the schema keeps the other
 * fields as they are. One asset from mainnet, other fields left out:
 *
 * ```ts
 * {
 *   id: 'GK2oddU8N4gbe4FZcviYwTBrLxqhne3g1Hr8iQbcNTz3', // the asset's address
 *   interface: 'V1_NFT',
 *   content: {
 *     metadata: {
 *       name: 'Saga Goose #292',
 *       attributes: [
 *         { trait_type: 'Fur', value: 'Pink' },
 *         { trait_type: 'Rarity Rank', value: 654, max_value: 999 },
 *       ],
 *     },
 *     links: { image: 'https://nftstorage.link/ipfs/bafy…/292' },
 *     files: [
 *       {
 *         uri: 'https://nftstorage.link/ipfs/bafy…/292',
 *         mime: 'image/jpeg',
 *         // Helius only:
 *         cdn_uri: 'https://cdn.helius-rpc.com/cdn-cgi/image//https://nftstorage.link/ipfs/bafy…/292',
 *       },
 *     ],
 *   },
 *   grouping: [
 *     {
 *       group_key: 'collection',
 *       group_value: '3sHu4493VYZYeyiqpZxDMzDVMS6hdg1gCP2QhyxQDkz1',
 *       verified: true, // its creator signed it: no sign it isn't spam
 *       // only with the `showCollectionMetadata` option:
 *       collection_metadata: { name: 'Saga Goose', symbol: 'SAGAG' },
 *     },
 *   ],
 *   compression: { compressed: true },
 * }
 * ```
 */
export const dasAssetSchema = z.looseObject({
  id: z.custom<Address>(
    (value) => typeof value === 'string' && isAddress(value),
  ),
  content: z
    .looseObject({
      metadata: z
        .looseObject({
          name: text,
          attributes: itemsThatParse(attributeSchema),
        })
        .optional()
        .catch(undefined),
      links: z.looseObject({ image: text }).optional().catch(undefined),
      files: itemsThatParse(fileSchema),
    })
    .optional(),
  grouping: itemsThatParse(
    z.looseObject({
      group_key: z.string(),
      collection_metadata: z
        .looseObject({ name: text })
        .optional()
        .catch(undefined),
    }),
  ),
  compression: z.looseObject({ compressed: z.boolean() }).optional(),
});

export type DasAsset = z.infer<typeof dasAssetSchema>;

/** A page of `getAssetsByOwner`'s reply. */
export const assetsPageSchema = z.looseObject({
  items: z.array(dasAssetSchema),
});
