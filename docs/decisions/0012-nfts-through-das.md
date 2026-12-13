# The NFT page lists NFTs through DAS `getAssetsByOwner`

- Status: accepted
- Date: 2026-12-12

## Context

The `/nfts` page shows the connected account's NFTs, with name, image and collection, on devnet and mainnet. Solana NFTs come in several formats (classic Token Metadata, compressed, Metaplex Core), each stored differently, and their images live in JSON files off the chain. Kit has no client for the Digital Asset Standard (DAS) API that indexes them all.

## Decision

- `getNfts` in `@repo/core` calls DAS `getAssetsByOwner` through a small typed client for that one method, built from Kit's parts ([`das.ts`](../../packages/core/src/nfts/das.ts)).
- Devnet calls Solana's public devnet RPC; mainnet calls [seance-api](https://github.com/andrej-kolic/seance-api), which forwards the method to its provider. Testnet's RPC has no DAS, so `hasNfts('testnet')` is false and the page asks for another network.

## Rejected

- Reading token accounts and each mint's metadata account from the chain: several calls per NFT, and it misses compressed and Core NFTs (37 of 50 in a mainnet sample were compressed).
- The Solana Foundation template's DAS client: its package, `@solana/kit-plugin-das`, isn't on npm, and copying it adds methods the app doesn't call.

## Consequences

- The page has no NFTs on testnet.
- Each mainnet page of NFTs costs 10 credits of the provider's plan (Helius free plan: 1M a month).
- Another DAS method is one more entry in `DasApi` and its schema in `dto.ts`.
