/**
 * The NFT model and the rules that turn a DAS asset, as `getAssetsByOwner`
 * returns it, into one: which image to show and whether the NFT is likely
 * spam. Anyone can send an NFT to any account, so the name, attributes and
 * image address are the sender's choice: every rule here treats them as
 * hostile.
 */

import type { Address } from '@solana/kit';
import type { SolanaNetwork } from '../solana/networks';
import type { DasAsset } from './dto';

/**
 * One NFT, ready to render. A compressed NFT with an image on Arweave:
 *
 * ```ts
 * {
 *   id: 'F37v…', // the asset's address
 *   name: 'Saga Goose #292',
 *   image: 'https://arweave.net/abc', // null: show a placeholder
 *   collection: 'Saga Geese', // null when it belongs to none
 *   compressed: true,
 *   likelySpam: false,
 * }
 * ```
 */
export interface Nft {
  readonly id: Address;
  readonly name: string;
  readonly image: string | null;
  readonly collection: string | null;
  readonly compressed: boolean;
  readonly likelySpam: boolean;
}

/**
 * One page of an account's NFTs. `hasNextPage` is true when the page is full,
 * so the next one may hold more: `{ nfts: [24 NFTs], hasNextPage: true }`.
 */
export interface NftPage {
  readonly nfts: readonly Nft[];
  readonly hasNextPage: boolean;
}

/**
 * How many NFTs one page holds: 24 fills whole rows of a grid of 2, 3, 4 or 6
 * columns.
 */
export const NFTS_PER_PAGE = 24;

// Testnet's public RPC has no DAS methods (checked 2026-12-09).
const NFT_NETWORKS: ReadonlySet<SolanaNetwork> = new Set(['devnet', 'mainnet']);

/** Whether `network` can list NFTs: `'devnet'` → true, `'testnet'` → false. */
export function hasNfts(network: SolanaNetwork): boolean {
  return NFT_NETWORKS.has(network);
}

type NftContent = NonNullable<DasAsset['content']>;

/** One attribute of an NFT, such as `{ trait_type: 'Eyes', value: 'Blue' }`. */
type NftAttribute = NonNullable<
  NonNullable<NftContent['metadata']>['attributes']
>[number];

// A web address: a scheme, `www.`, or letters, a dot and two or more letters
// that are not a file extension, so "TAKESAGA.com" and "JUP.RED PASS" match
// and "COLD_WAVE.jpg" doesn't.
const WEB_ADDRESS =
  /https?:\/\/|www\.|\b[a-z0-9-]{2,}\.(?!(?:jpe?g|png|gif|webp|svg|mp4|json)\b)[a-z]{2,}\b/i;

// Whole words only: "Redeemable" names a real silver redemption NFT.
const SPAM_WORDS = /\b(?:claim\w*|airdrop\w*|voucher|redeem|receivable)\b/i;

const LATIN = /\p{Script=Latin}/u;
const LOOK_ALIKE_SCRIPT = /[\p{Script=Cyrillic}\p{Script=Greek}]/u;

// A word with both Latin and Cyrillic or Greek letters, such as "WОLFS" with a
// Cyrillic О. A name in one other alphabet, or with a Cyrillic word beside a
// Latin one, doesn't match.
function hasMixedScriptWord(text: string): boolean {
  return text
    .split(/\s+/)
    .some((word) => LATIN.test(word) && LOOK_ALIKE_SCRIPT.test(word));
}

/**
 * Whether an NFT looks like spam, from its name and attributes:
 * `"Redeem NFT Voucher"` → true, `"Saga Goose #292"` → false. It is likely
 * spam when the name has a web address, `$`, one of the words claim, airdrop,
 * voucher, redeem or receivable, or a word that mixes Latin with Cyrillic or
 * Greek letters; or when an attribute has `$`, a web address or "time left",
 * such as `{ trait_type: 'Amount', value: '2500 JUP ($1473.84)' }`.
 *
 * It caught 41 of 43 spam NFTs and none of 46 real ones in a labeled set.
 * Spam that gives itself away only by its link, such as "Rare Pass", passes:
 * docs/decisions/0013-hide-spam-nfts-by-name-rules.md
 */
export function isLikelySpam(
  name: string,
  attributes: readonly NftAttribute[],
): boolean {
  if (
    WEB_ADDRESS.test(name) ||
    name.includes('$') ||
    SPAM_WORDS.test(name) ||
    hasMixedScriptWord(name)
  ) {
    return true;
  }
  return attributes.some(({ trait_type, value }) => {
    const text = `${trait_type ?? ''} ${value ?? ''}`;
    return (
      text.includes('$') || WEB_ADDRESS.test(text) || /time left/i.test(text)
    );
  });
}

// Hosts that NFT images are stored on in practice, from the Solana
// Foundation's DAS template (app/lib/nft-image.ts). A leading `.` allows any
// subdomain. The site's Content-Security-Policy `img-src` must list the same
// hosts: infra/aws/templates/cloudfront-site.yaml.
const IMAGE_HOSTS = [
  'arweave.net',
  '.arweave.net',
  'gateway.irys.xyz',
  '.irys.xyz',
  'ipfs.io',
  '.ipfs.dweb.link',
  'nftstorage.link',
  '.ipfs.nftstorage.link',
  'gateway.pinata.cloud',
  '.mypinata.cloud',
  'shdw-drive.genesysgo.net',
];

// Helius's image CDN, which fetches and shrinks the original on its own
// server. Its address is the original's behind this prefix.
const HELIUS_CDN = 'https://cdn.helius-rpc.com/cdn-cgi/image/';

const IPFS_GATEWAY = 'https://ipfs.io/ipfs/';

function isAllowedHost(hostname: string): boolean {
  return IMAGE_HOSTS.some((host) =>
    host.startsWith('.') ? hostname.endsWith(host) : hostname === host,
  );
}

// The address the NFT names for its image: `links.image`, else its first file
// whose type is an image, else its first file.
function originalImage({ links, files = [] }: NftContent) {
  return (
    links?.image ||
    files.find(({ mime }) => mime?.startsWith('image/'))?.uri ||
    files[0]?.uri
  );
}

/**
 * The address to load an NFT's image from, or null when there is none that is
 * safe to load. Loading an image tells its host the visitor's IP address, so
 * the image comes from Helius's CDN when the RPC gives one (mainnet), else
 * only from a known storage host; an `ipfs://` address goes through a public
 * IPFS gateway, and a `data:image/` address passes.
 *
 * ```ts
 * nftImageUrl({ links: { image: 'ipfs://bafy…/1.png' } })
 * // → 'https://ipfs.io/ipfs/bafy…/1.png'
 * nftImageUrl({ links: { image: 'https://i.ibb.co/x.png' } }) // → null
 * ```
 *
 * Render it only in an `<img>`, never inline: an SVG image runs no script
 * there. Why: docs/decisions/0014-nft-images-only-from-known-hosts.md
 */
export function nftImageUrl(content: NftContent): string | null {
  const original = originalImage(content);
  if (!original) return null;

  const cdn = content.files?.find(({ uri }) => uri === original)?.cdn_uri;
  if (cdn?.startsWith(HELIUS_CDN)) return cdn;

  if (original.startsWith('data:image/')) return original;
  if (original.startsWith('ipfs://')) {
    return IPFS_GATEWAY + original.slice('ipfs://'.length);
  }
  if (!URL.canParse(original)) return null;
  const url = new URL(original);
  return url.protocol === 'https:' && isAllowedHost(url.hostname)
    ? url.href
    : null;
}

/**
 * The NFT that the DAS asset `asset` describes. An asset with no name gets
 * `''`, one with no image or one that isn't safe to load gets a null `image`.
 */
export function toNft(asset: DasAsset): Nft {
  const { content = {} } = asset;
  const name = content.metadata?.name?.trim() ?? '';
  const collection = asset.grouping?.find(
    ({ group_key }) => group_key === 'collection',
  );
  return {
    id: asset.id,
    name,
    image: nftImageUrl(content),
    collection: collection?.collection_metadata?.name || null,
    compressed: asset.compression?.compressed ?? false,
    likelySpam: isLikelySpam(name, content.metadata?.attributes ?? []),
  };
}
