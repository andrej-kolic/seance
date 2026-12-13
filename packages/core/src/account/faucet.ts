/**
 * Links to faucet.solana.com, the Solana Foundation's web faucet. The public
 * devnet and testnet RPC servers refuse `requestAirdrop` (HTTP 410), so the
 * page sends the user there for SOL instead of airdropping it itself.
 */

import type { Address } from '@solana/kit';
import type { SolanaNetwork } from '../solana/networks';

/**
 * Returns the faucet page for `accountAddress` on `network`, with the address
 * and network already filled in, or `null` on mainnet, which has no faucet.
 * The faucet's page code reads these parameters; they are not documented, so
 * if they stop working the link still opens the faucet.
 * @example
 * faucetUrl('devnet', owner);
 * // 'https://faucet.solana.com/?walletAddress=<owner>&cluster=devnet'
 */
export function faucetUrl(
  network: SolanaNetwork,
  accountAddress: Address,
): string | null {
  if (network === 'mainnet') return null;
  const url = new URL('https://faucet.solana.com/');
  url.searchParams.set('walletAddress', accountAddress);
  url.searchParams.set('cluster', network);
  return url.href;
}
