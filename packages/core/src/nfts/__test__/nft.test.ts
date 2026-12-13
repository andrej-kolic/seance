import { address } from '@solana/kit';
import { describe, expect, it } from 'vitest';
import { dasAssetSchema } from '../dto';
import { hasNfts, isLikelySpam, nftImageUrl, toNft } from '../nft';

// Names from mainnet NFTs: the spam is from filtoor/cnft-spam-filter's labeled
// set and a sample account; the real ones from the same set.
describe('isLikelySpam', () => {
  it.each([
    '1600$ Random Ticket TAKESAGA.com',
    'JUP.RED PASS',
    'RAYD.PROMO Luxury Pass',
    'Visit https://example.test',
    'Redeem NFT Voucher',
    '💰 NFT Voucher',
    'Receivable NFT Token',
    'Claim You BOME',
    'Airdrop Pass',
    // A Cyrillic О and е among Latin letters.
    'A WОLFS #1322',
    'Slеrf #1258',
  ])('returnsTrue_forSpamName %s', (name) => {
    expect(isLikelySpam(name, [])).toBe(true);
  });

  it.each([
    'Saga Goose #292',
    '“COLD_WAVE.jpg”',
    'Prototype0 Redeemable Button',
    'Five-0 Card 💥',
    'Cyberfrogs x Saga drop',
    'Neo Lads : Sailormoon',
    // One word in each alphabet, not a look-alike.
    'Строка Saga',
    '',
  ])('returnsFalse_forRealName %s', (name) => {
    expect(isLikelySpam(name, [])).toBe(false);
  });

  it.each([
    [{ trait_type: 'Amount', value: '2500 JUP ($1473.84)' }],
    [{ trait_type: 'TIME LEFT', value: '2 hours' }],
    [{ trait_type: 'WEBSITE', value: 'jupdrops.com' }],
  ])('returnsTrue_whenAnAttributeLooksLikeSpam %o', (attribute) => {
    expect(isLikelySpam('Limited Drop', [attribute])).toBe(true);
  });

  it('returnsFalse_forPlainAttributes', () => {
    expect(
      isLikelySpam('Saga Goose #292', [
        { trait_type: 'Background', value: 'Orange' },
        { trait_type: 'Level', value: '3' },
        {},
      ]),
    ).toBe(false);
  });
});

describe('nftImageUrl', () => {
  it('returnsTheHeliusCdnAddress_whenTheImageFileHasOne', () => {
    const cdn =
      'https://cdn.helius-rpc.com/cdn-cgi/image//https://i.ibb.co/x.png';

    expect(
      nftImageUrl({
        links: { image: 'https://i.ibb.co/x.png' },
        files: [{ uri: 'https://i.ibb.co/x.png', cdn_uri: cdn }],
      }),
    ).toBe(cdn);
  });

  it('ignoresACdnAddress_onAnotherHost', () => {
    expect(
      nftImageUrl({
        links: { image: 'https://i.ibb.co/x.png' },
        files: [
          { uri: 'https://i.ibb.co/x.png', cdn_uri: 'https://evil.test/x.png' },
        ],
      }),
    ).toBeNull();
  });

  it.each([
    'https://arweave.net/abc',
    'https://abc.arweave.net/def',
    'https://bafyabc.ipfs.nftstorage.link/1.png',
    'https://shdw-drive.genesysgo.net/abc/1.png',
  ])('returnsTheImage_onAnAllowedHost %s', (image) => {
    expect(nftImageUrl({ links: { image } })).toBe(image);
  });

  it.each([
    'https://i.ibb.co/x.png',
    'https://arweave.net.evil.test/x.png',
    'http://arweave.net/abc',
    'javascript:alert(1)',
    'not a url',
  ])('returnsNull_forAnImageItMayNotLoad %s', (image) => {
    expect(nftImageUrl({ links: { image } })).toBeNull();
  });

  it('loadsAnIpfsImage_throughAGateway', () => {
    expect(nftImageUrl({ links: { image: 'ipfs://bafyabc/1.png' } })).toBe(
      'https://ipfs.io/ipfs/bafyabc/1.png',
    );
  });

  it('passesADataImage', () => {
    const image = 'data:image/png;base64,iVBORw0KGgo=';

    expect(nftImageUrl({ links: { image } })).toBe(image);
  });

  it('takesTheFirstImageFile_whenTheLinksHaveNoImage', () => {
    expect(
      nftImageUrl({
        files: [
          { uri: 'https://arweave.net/meta.json', mime: 'application/json' },
          { uri: 'https://arweave.net/1.png', mime: 'image/png' },
        ],
      }),
    ).toBe('https://arweave.net/1.png');
  });

  it('returnsNull_whenThereIsNoImage', () => {
    expect(nftImageUrl({})).toBeNull();
  });
});

describe('hasNfts', () => {
  it('returnsTrue_onDevnetAndMainnet_falseOnTestnet', () => {
    expect(hasNfts('devnet')).toBe(true);
    expect(hasNfts('mainnet')).toBe(true);
    expect(hasNfts('testnet')).toBe(false);
  });
});

const ID = address('F37vPC5PA6nnXf8PTJufxBbsTb42oBUFVqYmtujQxUsZ');

describe('toNft', () => {
  it('readsTheNameImageCollectionAndCompression', () => {
    const asset = dasAssetSchema.parse({
      id: ID,
      content: {
        metadata: { name: ' Saga Goose #292 ' },
        links: { image: 'https://arweave.net/1.png' },
      },
      grouping: [
        {
          group_key: 'collection',
          group_value: 'Coll',
          collection_metadata: { name: 'Saga Geese' },
        },
      ],
      compression: { compressed: true },
    });

    expect(toNft(asset)).toEqual({
      id: ID,
      name: 'Saga Goose #292',
      image: 'https://arweave.net/1.png',
      collection: 'Saga Geese',
      compressed: true,
      likelySpam: false,
    });
  });

  it('marksSpam_andTreatsWrongTypedMetadataAsMissing', () => {
    const asset = dasAssetSchema.parse({
      id: ID,
      content: {
        metadata: {
          name: 'Airdrop Pass',
          attributes: 'not a list',
        },
        links: { image: 42 },
      },
    });

    expect(toNft(asset)).toEqual({
      id: ID,
      name: 'Airdrop Pass',
      image: null,
      collection: null,
      compressed: false,
      likelySpam: true,
    });
  });

  it('keepsTheItemsThatParse_whenAListHasABadItem', () => {
    const asset = dasAssetSchema.parse({
      id: ID,
      content: {
        metadata: {
          name: 'Rare Pass',
          attributes: [
            { trait_type: 'Amount', value: '2500 JUP ($1473.84)' },
            'x',
          ],
        },
        files: [null, { uri: 'https://arweave.net/1.png' }],
      },
      grouping: [
        42,
        { group_key: 'collection', collection_metadata: { name: 'Passes' } },
      ],
    });

    expect(toNft(asset)).toMatchObject({
      image: 'https://arweave.net/1.png',
      collection: 'Passes',
      likelySpam: true,
    });
  });
});
