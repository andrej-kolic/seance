# Token names come from a built-in list in core, carried on `TokenHolding`

- Status: accepted
- Date: 2026-12-07

## Context

The wallet page lists the SPL tokens an account holds. The RPC's `getTokenAccountsByOwner` gives each token's mint address and amount, but no name, symbol or logo, so the page showed `4zMM…ncDU` where wallets such as Phantom show "USD Coin".

Devnet USDC, the token Circle's faucet hands out, has no name on devnet at all. Circle issues no USDC on testnet.

## Decision

`@repo/core` holds a list of known tokens per network in `packages/core/src/account/token-info.ts`: devnet and mainnet USDC for now. `getTokenHoldings(rpcUrl, network, accountAddress)` looks each mint up and sets `TokenHolding.info` to its name, symbol and logo name, such as `{ name: 'USD Coin', symbol: 'USDC', logo: 'usdc' }`, and leaves `info` out for a token the list doesn't hold.

The logo is a name, not an image: each client ships its own image files and maps the name to one, as the web app does in `packages/web/src/features/account/token-logo.ts`. A client shows the shortened mint for a token with no `info`, and no logo for a name it has no image for.

## Rejected

- Read each token's name record from the chain: any token can name itself "USD Coin", so the page would need a vetted list anyway, and devnet USDC has no name record. It also costs an RPC request per token, and a logo costs a second request to whatever server the record names.
- Fetch a vetted token list from a service such as Jupiter's: one more request and service to depend on, and such lists cover mainnet, not devnet, where the page is used most.
- The page looks names up itself with `getTokenInfo`: every other client would have to repeat the lookup, while core already turns RPC replies into the models clients render.

## Consequences

- A new token needs an entry in `token-info.ts`, and an image file in each client that should show its logo.
- `getTokenHoldings` takes the network, which must match `rpcUrl`'s network; the web app passes both from the same wallet client.
- Tokens outside the list, which is most mainnet tokens, show their shortened mint.
