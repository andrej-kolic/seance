/**
 * Links to Solana Explorer, the Solana Foundation's public block explorer.
 */

import type { Address } from '@solana/kit';
import type { SolanaNetwork } from './networks';

/**
 * Returns the Explorer page of the transaction with `signature` on `network`.
 * Mainnet is Explorer's default, so its link names no cluster.
 * @example
 * explorerTransactionUrl('devnet', signature);
 * // 'https://explorer.solana.com/tx/<signature>?cluster=devnet'
 */
export function explorerTransactionUrl(
  network: SolanaNetwork,
  signature: string,
): string {
  return explorerUrl(network, 'tx', signature);
}

/**
 * Returns the Explorer page of the account at `accountAddress` on `network`,
 * such as a token's mint. Like `explorerTransactionUrl`, a mainnet link names
 * no cluster.
 * @example
 * explorerAddressUrl('devnet', mint);
 * // 'https://explorer.solana.com/address/<mint>?cluster=devnet'
 */
export function explorerAddressUrl(
  network: SolanaNetwork,
  accountAddress: Address,
): string {
  return explorerUrl(network, 'address', accountAddress);
}

function explorerUrl(
  network: SolanaNetwork,
  page: 'tx' | 'address',
  id: string,
): string {
  const url = new URL(
    `https://explorer.solana.com/${page}/${encodeURIComponent(id)}`,
  );
  if (network !== 'mainnet') url.searchParams.set('cluster', network);
  return url.href;
}
