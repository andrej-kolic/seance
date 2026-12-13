import { address, type Address } from '@solana/kit';
import type { SolanaNetwork } from '../solana/networks';

/**
 * What a client shows for a token in place of its mint address. The RPC
 * gives a token no name, so this comes from a list built into the app.
 * Why a built-in list:
 * docs/decisions/0008-token-names-from-built-in-list-in-core.md
 * @example
 * { name: 'USD Coin', symbol: 'USDC', logo: 'usdc' }
 */
export interface TokenInfo {
  /** The token's full name, such as `USD Coin`. */
  name: string;
  /** The short name shown after an amount, such as `USDC` in `12.5 USDC`. */
  symbol: string;
  /**
   * The token's logo: a name such as `usdc`, which each client turns into an
   * image file of its own. Leave it out when the client has no image.
   */
  logo?: string;
}

// Keyed by network, because the same token has a different mint address on
// each network. Devnet USDC is the token Circle's faucet hands out
// (docs/wallet.md), and it has no name on the network itself. Circle issues
// no USDC on testnet.
const USDC: TokenInfo = { name: 'USD Coin', symbol: 'USDC', logo: 'usdc' };
const BUILT_IN_TOKENS: Record<
  SolanaNetwork,
  ReadonlyMap<Address, TokenInfo>
> = {
  devnet: new Map([
    [address('4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU'), USDC],
  ]),
  testnet: new Map(),
  mainnet: new Map([
    [address('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'), USDC],
  ]),
};

/**
 * Returns the name, symbol and logo of the token whose mint address is
 * `mint` on `network`, or `undefined` for a token the app doesn't know; a
 * client then shows the mint address.
 * @example
 * const devnetUsdc = address('4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU');
 * getTokenInfo('devnet', devnetUsdc);
 * // { name: 'USD Coin', symbol: 'USDC', logo: 'usdc' }
 * getTokenInfo('testnet', devnetUsdc); // undefined
 */
export function getTokenInfo(
  network: SolanaNetwork,
  mint: Address,
): TokenInfo | undefined {
  return BUILT_IN_TOKENS[network].get(mint);
}
