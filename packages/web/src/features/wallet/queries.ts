/**
 * TanStack Query options for the connected account's balance and recent
 * transactions: `Balance` and `RecentTransactions` on the wallet page read
 * them.
 */

import { queryOptions } from '@tanstack/react-query';
import {
  getBalance,
  getRecentTransactions,
  type SolanaNetwork,
} from '@repo/core';

/**
 * The balance of `address` on `network`, read from `rpcUrl`: pass the wallet
 * client's own `network` and `rpcUrl`, so the key and the address move
 * together.
 */
export function balanceQueryOptions(
  network: SolanaNetwork,
  rpcUrl: string,
  address: string,
) {
  return queryOptions({
    queryKey: ['balance', network, address],
    queryFn: () => getBalance(rpcUrl, address),
    // A failed load shows its error at once, as a loader's does:
    // docs/template/decisions/T0026-server-state-with-tanstack-query.md
    retry: false,
  });
}

/**
 * The newest transactions of `address` on `network`, read from `rpcUrl`, with
 * the same arguments as `balanceQueryOptions`.
 */
export function recentTransactionsQueryOptions(
  network: SolanaNetwork,
  rpcUrl: string,
  address: string,
) {
  return queryOptions({
    queryKey: ['transactions', network, address],
    queryFn: () => getRecentTransactions(rpcUrl, address),
    retry: false,
  });
}
