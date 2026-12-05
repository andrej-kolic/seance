/**
 * Query options for the data the wallet page loads: the connected account's
 * balance and recent transactions, the fee for a transfer, and the minimum
 * balance an account must keep. The `Balance`, `RecentTransactions` and
 * `SendSol` components use them.
 */

import {
  keepPreviousData,
  queryOptions,
  skipToken,
} from '@tanstack/react-query';
import {
  getBalance,
  getRecentTransactions,
  getRentExemptMinimum,
  getTransferFee,
  type SolanaNetwork,
  type Transfer,
} from '@repo/core';

/**
 * Query options for the balance of `address` on `network`, loaded from
 * `rpcUrl`. Pass the `network` and `rpcUrl` of the same wallet client, so the
 * cached balance always belongs to the network it was loaded from.
 */
export function balanceQueryOptions(
  network: SolanaNetwork,
  rpcUrl: string,
  address: string,
) {
  return queryOptions({
    queryKey: ['balance', network, address],
    queryFn: () => getBalance(rpcUrl, address),
    // Show a failed load's error right away instead of retrying, as route
    // loaders do. Why:
    // docs/template/decisions/T0026-server-state-with-tanstack-query.md
    retry: false,
  });
}

/**
 * Query options for the newest transactions of `address`. It takes the same
 * arguments as `balanceQueryOptions`.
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

/**
 * Query options for the network fee of sending `transfer` from the address
 * `from`. It takes the same `network` and `rpcUrl` as `balanceQueryOptions`.
 * While `transfer` is null, it sends no request. While a new fee loads, the
 * previous fee stays on screen.
 */
export function transferFeeQueryOptions(
  network: SolanaNetwork,
  rpcUrl: string,
  from: string,
  transfer: Transfer | null,
) {
  return queryOptions({
    // The amount is a string here because TanStack Query turns keys into
    // JSON, and JSON can't hold a bigint.
    queryKey: [
      'transfer-fee',
      network,
      from,
      transfer?.destination,
      transfer?.amount.toString(),
    ],
    queryFn: transfer
      ? () =>
          getTransferFee(rpcUrl, from, transfer.destination, transfer.amount)
      : skipToken,
    placeholderData: keepPreviousData,
    retry: false,
  });
}

/**
 * Query options for the minimum balance a wallet account must keep on
 * `network`, loaded from `rpcUrl`. Only an account emptied completely may hold
 * less.
 */
export function rentExemptMinimumQueryOptions(
  network: SolanaNetwork,
  rpcUrl: string,
) {
  return queryOptions({
    queryKey: ['rent-exempt-minimum', network],
    queryFn: () => getRentExemptMinimum(rpcUrl),
    retry: false,
  });
}
