# Hide likely spam NFTs by rules on the name and attributes

- Status: accepted
- Date: 2026-12-12

## Context

Anyone can send an account an NFT, and spam ones advertise scam sites in their names. Wallets such as Phantom and Solflare hide spam with marketplace lists and models they don't publish; DAS has no spam field.

## Decision

`isLikelySpam` in [`nft.ts`](../../packages/core/src/nfts/nft.ts) marks an NFT as likely spam when its name has a web address, `$`, one of the words claim, airdrop, voucher, redeem or receivable, or a word that mixes Latin with Cyrillic or Greek letters; or when an attribute has `$`, a web address or "time left". The page hides these until "Show hidden" is ticked. On a labeled set of 43 spam and 46 real NFTs ([`filtoor/cnft-spam-filter`](https://github.com/filtoor/cnft-spam-filter)) it caught 41 spam and hid no real one.

## Rejected

- Showing only verified collections: verified collections hold scams ("Claim You BOME"), and real NFTs often have none.
- Emoji in the name: it hid a real NFT and caught no spam the rules missed.
- A web address in the description: it hid 7 of the 46 real NFTs.
- A marketplace's verified list, as Solflare does: it needs a marketplace API and its key.

## Consequences

- Spam that gives itself away only in its image or link, such as "Rare Pass", shows.
- A real NFT the rules match stays hidden behind the checkbox, not lost.
- New spam patterns need a rule change and a recheck against the labeled set.
