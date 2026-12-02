/**
 * TanStack Query options for the connected account's balance: `Balance` on the
 * wallet page reads it.
 */

import { queryOptions } from '@tanstack/react-query';
import { getBalance, type SolanaNetwork } from '@repo/core';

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
    // docs/template/decisions/0026-server-state-with-tanstack-query.md
    retry: false,
  });
}
