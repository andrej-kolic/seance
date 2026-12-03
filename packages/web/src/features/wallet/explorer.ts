/**
 * Links to Solana Explorer, the Solana Foundation's public block explorer.
 */

import type { SolanaNetwork } from '@repo/core';

/**
 * The Explorer page of the transaction with `signature` on `network`. Mainnet
 * is Explorer's default, so its link names no cluster.
 */
export function explorerTransactionUrl(
  network: SolanaNetwork,
  signature: string,
): string {
  const url = new URL(
    `https://explorer.solana.com/tx/${encodeURIComponent(signature)}`,
  );
  if (network !== 'mainnet') url.searchParams.set('cluster', network);
  return url.href;
}
