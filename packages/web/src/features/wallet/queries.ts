/**
 * Query options for the data the wallet page loads: the connected account's
 * balance, tokens and recent transactions, the fee for a SOL or token
 * transfer, a token transfer's recipient, and the minimum balances a wallet
 * and a token account must keep. The `Balance`, `Tokens`,
 * `RecentTransactions`, `SendSol` and `SendToken` components use them.
 */

import {
  keepPreviousData,
  queryOptions,
  skipToken,
} from '@tanstack/react-query';
import type { Address } from '@solana/kit';
import {
  getBalance,
  getRecentTransactions,
  getRentExemptMinimum,
  getTokenAccountRent,
  getTokenHoldings,
  getTokenRecipient,
  getTokenTransferFee,
  getSolTransferFee,
  type SolanaNetwork,
  type TokenHolding,
  type TokenTransfer,
  type SolTransfer,
} from '@repo/core';

// The key and settings both balance queries share, so a balance has one
// cache entry that every reader loads and keeps the same way.
function balanceQueryBase(network: SolanaNetwork, address: Address | null) {
  return {
    queryKey: ['balance', network, address] as const,
    // Show a failed load's error right away instead of retrying, as route
    // loaders do. Why:
    // docs/template/decisions/T0026-server-state-with-tanstack-query.md
    retry: false,
  };
}

/**
 * Query options for the balance of `address` on `network`, loaded from
 * `rpcUrl`. Pass the `network` and `rpcUrl` of the same wallet client, so the
 * cached balance always belongs to the network it was loaded from.
 */
export function balanceQueryOptions(
  network: SolanaNetwork,
  rpcUrl: string,
  address: Address,
) {
  return queryOptions({
    ...balanceQueryBase(network, address),
    queryFn: () => getBalance(rpcUrl, address),
  });
}

/**
 * Query options for the balance of the address a user typed, such as a
 * recipient's, which is null while the text is not an address: then it sends
 * no request. It reads the same cache entry as `balanceQueryOptions`, so
 * invalidating an address's balance reloads it in both queries.
 */
export function typedAddressBalanceQueryOptions(
  network: SolanaNetwork,
  rpcUrl: string,
  address: Address | null,
) {
  return queryOptions({
    ...balanceQueryBase(network, address),
    queryFn: address ? () => getBalance(rpcUrl, address) : skipToken,
  });
}

/**
 * Query options for the newest transactions of `address`. It takes the same
 * arguments as `balanceQueryOptions`.
 */
export function recentTransactionsQueryOptions(
  network: SolanaNetwork,
  rpcUrl: string,
  address: Address,
) {
  return queryOptions({
    queryKey: ['transactions', network, address],
    queryFn: () => getRecentTransactions(rpcUrl, address),
    retry: false,
  });
}

/**
 * Query options for the tokens that `address` holds, sorted by mint address.
 * It takes the same arguments as `balanceQueryOptions`.
 */
export function tokensQueryOptions(
  network: SolanaNetwork,
  rpcUrl: string,
  address: Address,
) {
  return queryOptions({
    queryKey: ['tokens', network, address],
    queryFn: () => getTokenHoldings(rpcUrl, network, address),
    retry: false,
  });
}

/**
 * Query options for the network fee of sending `transfer` from the address
 * `from`. It takes the same `network` and `rpcUrl` as `balanceQueryOptions`.
 * While `transfer` is null, it sends no request. While a new fee loads, the
 * previous fee stays on screen.
 */
export function solTransferFeeQueryOptions(
  network: SolanaNetwork,
  rpcUrl: string,
  from: Address,
  transfer: SolTransfer | null,
) {
  return queryOptions({
    // The amount is a string here because TanStack Query turns keys into
    // JSON, and JSON can't hold a bigint.
    queryKey: [
      'sol-transfer-fee',
      network,
      from,
      transfer?.destination,
      transfer?.amount.toString(),
    ],
    queryFn: transfer
      ? () =>
          getSolTransferFee(rpcUrl, from, transfer.destination, transfer.amount)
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

/**
 * Query options for the network fee of sending `transfer` of `holding`'s
 * token from the address `from`. It behaves like `solTransferFeeQueryOptions`.
 */
export function tokenTransferFeeQueryOptions(
  network: SolanaNetwork,
  rpcUrl: string,
  from: Address,
  holding: TokenHolding,
  transfer: TokenTransfer | null,
) {
  return queryOptions({
    // The holding's amount is left out: the fee doesn't depend on it.
    queryKey: [
      'token-transfer-fee',
      network,
      from,
      holding.source,
      holding.mint,
      holding.decimals,
      transfer?.recipient,
      transfer?.amount.toString(),
    ],
    queryFn: transfer
      ? () => getTokenTransferFee(rpcUrl, from, holding, transfer)
      : skipToken,
    placeholderData: keepPreviousData,
    retry: false,
  });
}

/**
 * Query options for what the network says about `recipient` as the receiver
 * of the token `mint`: whether it is a token account instead of a wallet, and
 * whether it has its token account for the mint. It takes the same `network`
 * and `rpcUrl` as `balanceQueryOptions`. While `recipient` is null, it sends
 * no request.
 */
export function tokenRecipientQueryOptions(
  network: SolanaNetwork,
  rpcUrl: string,
  recipient: Address | null,
  mint: Address,
) {
  return queryOptions({
    queryKey: ['token-recipient', network, recipient, mint],
    queryFn: recipient
      ? () => getTokenRecipient(rpcUrl, recipient, mint)
      : skipToken,
    retry: false,
  });
}

/**
 * Query options for what a new token account costs on `network`, which a
 * token send pays when the recipient has no token account for the mint.
 */
export function tokenAccountRentQueryOptions(
  network: SolanaNetwork,
  rpcUrl: string,
) {
  return queryOptions({
    queryKey: ['token-account-rent', network],
    queryFn: () => getTokenAccountRent(rpcUrl),
    retry: false,
  });
}
