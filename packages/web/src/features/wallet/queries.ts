/**
 * TanStack Query options for the connected account's balance: `Balance` on the
 * wallet page reads it.
 */

import { queryOptions } from '@tanstack/react-query';
import { getBalance } from '@repo/core';
import { apiBaseUrl } from '../../config/api';

export function balanceQueryOptions(address: string) {
  return queryOptions({
    queryKey: ['balance', address],
    queryFn: () => getBalance(apiBaseUrl, address),
    // A failed load shows the route's error screen at once, as a loader's
    // does: docs/template/decisions/0026-server-state-with-tanstack-query.md
    retry: false,
  });
}
