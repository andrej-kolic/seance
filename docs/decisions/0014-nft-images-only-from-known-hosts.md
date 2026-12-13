# Load NFT images only from Helius's CDN, known storage hosts and `data:`

- Status: accepted
- Date: 2026-12-12

## Context

An NFT names its image's address in its metadata, which its sender controls. Loading the image tells that host the visitor's IP address, so a spam NFT can track who looks at it.

## Decision

- `nftImageUrl` in [`nft.ts`](../../packages/core/src/nfts/nft.ts) gives, in order: Helius's CDN copy when the RPC returns one (mainnet), a `data:image/` address, an `ipfs://` address through `ipfs.io`, or an `https` address on a known storage host from the Solana Foundation's DAS template (Arweave, Irys, IPFS gateways, Pinata, Shadow Drive). Anything else gives `null`, and the page shows a placeholder.
- The site's `Content-Security-Policy` `img-src` in [`cloudfront-site.yaml`](../../infra/aws/templates/cloudfront-site.yaml) lists the same hosts and `data:`.
- Images render only in `<img>`, where an SVG runs no script.

## Rejected

- Loading any host: shows the visitor's IP address to the sender, and `img-src` would have to allow all of `https:`.
- Building a Helius CDN address for every image: it works for any original without a key, but Helius doesn't document it.

## Consequences

- Images on other hosts, such as `i.ibb.co`, S3 or Google Cloud Storage, show a placeholder, spam and real NFTs alike.
- Adding a host takes a change to `IMAGE_HOSTS` and to `img-src`, and an infrastructure deploy.
