# The NFT feature

Séance's [`nfts`](../packages/core/src/nfts) feature in `@repo/core` lists an account's NFTs with `getAssetsByOwner`, a method of the Digital Asset Standard (DAS) API that Kit doesn't type, through its own small client in [`das.ts`](../packages/core/src/nfts/das.ts). Devnet's public RPC and mainnet's `seance-api` answer it; testnet's RPC doesn't, so `hasNfts('testnet')` is false. Why: [The NFT page lists NFTs through DAS `getAssetsByOwner`](decisions/0012-nfts-through-das.md).

It follows [core.md](template/core.md): the RPC's reply is parsed by [`dto.ts`](../packages/core/src/nfts/dto.ts) and turned into the `Nft` model by `toNft` in [`nft.ts`](../packages/core/src/nfts/nft.ts). It shares the network type and error logging with the [wallet feature](wallet.md).

## Spam and images

Anyone can send an account an NFT, so `nft.ts` treats its metadata as hostile:

- `likelySpam` is true when the name or an attribute has a web address or `$`, the name has a word such as "claim" or "airdrop", or it mixes Latin with Cyrillic or Greek letters. The page hides these until the user ticks "Show hidden". Why: [Hide likely spam NFTs by rules on the name and attributes](decisions/0013-hide-spam-nfts-by-name-rules.md).
- `image` is only an address that is safe to load: Helius's CDN, a known storage host, an IPFS gateway or a `data:` image. Any other address gives `null`, and the page shows a placeholder, so a spam image's host never sees the visitor's IP address. Why: [Load NFT images only from Helius's CDN, known storage hosts and `data:`](decisions/0014-nft-images-only-from-known-hosts.md). To allow another host, add it to `IMAGE_HOSTS` in `nft.ts` and to `img-src` in [`cloudfront-site.yaml`](../infra/aws/templates/cloudfront-site.yaml), then deploy the AWS infrastructure (`Deploy: AWS: Infrastructure`); without the second, the browser blocks its images on AWS.

## Test it

Unit tests, E2E tests and local dev answer `getAssetsByOwner` from the mocked RPC in [`nfts/mocks.ts`](../packages/core/src/nfts/mocks.ts), on devnet and mainnet; on testnet it replies "Method not found", as the real testnet does. Every account holds 30 sample NFTs, more than the page's first 24, so it shows "Load more": two "Séance Ghost" NFTs with images, "Candle", whose image is on a host the page may not load, the spam "Airdrop Pass", then "Séance Ghost #3" to "#28".

- `resetNfts({ [address]: [{ name: 'Saga Goose #292' }] })`, from `@repo/core/mocks/handlers`, gives one others, in that order; `resetNfts({ [address]: [] })` leaves it with none. A `FakeNft` also takes `image`, `collection`, `compressed` and `attributes`.
- `network.use(failRpcMethod(url, 'getAssetsByOwner'))` fails the request with HTTP 500, as for the [wallet's methods](wallet.md#test-it).

## Get demo NFTs on devnet

To see the page with a real wallet, mint the demo NFTs in [`demo-nfts`](demo-nfts) to the wallet's devnet address: a ghost, a moon and a candle, and the ghost on other backgrounds in `ghost-<color>.json`. `collection.json` is the metadata of their "Séance" collection: create it once with `createCollection`, and pass it as `collection` to `create`, or the card shows no collection. Each is a Metaplex Core NFT whose metadata link is its file's raw GitHub address at a fixed commit, such as `https://raw.githubusercontent.com/andrej-kolic/seance/<commit>/docs/demo-nfts/ghost.json`, so the link works only after that commit is pushed, and never changes. The images are `data:` SVGs inside the files, so they need no hosting.

1. Make a payer key with `generateSigner` or `solana-keygen new`, and fund its address at <https://faucet.solana.com>; one devnet SOL pays for many NFTs. It signs and pays, so the wallet's own key stays in the wallet.
2. In a folder outside the repo, install `@metaplex-foundation/umi`, `@metaplex-foundation/umi-bundle-defaults` and `@metaplex-foundation/mpl-core`, and run, once per file, with the name from that file:

   ```ts
   const umi = createUmi('https://api.devnet.solana.com').use(mplCore());
   umi.use(keypairIdentity(umi.eddsa.createKeypairFromSecretKey(payerSecret)));
   await create(umi, {
     asset: generateSigner(umi),
     name: 'Séance Ghost',
     uri,
     owner: publicKey(walletAddress),
   }).sendAndConfirm(umi);
   ```

Devnet's `getAssetsByOwner` lists a new NFT within seconds, its image a few seconds later.
