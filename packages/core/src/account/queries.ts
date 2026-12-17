/**
 * TanStack Query definitions for the account's data: plain objects every
 * client passes to its own `QueryClient`, such as
 * `useQuery(accountQueries.balance(connection, address))` in React or
 * `client.query(accountQueries.balance(connection, address))` in a CLI.
 * Each takes one network's connection, and its key names that network, so a
 * cached answer always belongs to the network it was loaded from.
 */

import {
  skipToken,
  type InfiniteData,
  type InfiniteQueryExecuteOptions,
  type QueryExecuteOptions,
} from '@tanstack/query-core';
import type { Address, Lamports, Signature } from '@solana/kit';
import type { SolanaConnection } from '../solana/connection';
import type { SolanaNetwork } from '../solana/networks';
import { retryWhenRateLimited } from '../solana/rate-limit';
import type { TransactionCursor, TransactionPage } from './api';
import type { TokenHolding } from './token-holding';
import type { Transfer } from './transfer';

/** Query keys, so every client caches and invalidates the same entries. */
export const accountKeys = {
  /** The balance of `address`, such as `['balance', 'devnet', '7xKX…']`. */
  balance: (network: SolanaNetwork, address: Address | null) =>
    ['balance', network, address] as const,
  /** The pages of `address`'s transactions, newest first. */
  transactions: (network: SolanaNetwork, address: Address) =>
    ['transactions', network, address] as const,
  /**
   * What the transaction `signature` did to `address`. Not under
   * `transactions`: invalidating the list must not reload every row.
   */
  transfer: (network: SolanaNetwork, address: Address, signature: Signature) =>
    ['transfer', network, address, signature] as const,
  /** The tokens that `address` holds. */
  tokens: (network: SolanaNetwork, address: Address) =>
    ['tokens', network, address] as const,
};

// import(): a client's startup code may import these definitions, and a
// static import would bring in the RPC code and Kit with them.
const api = () => import('./api');

export const accountQueries = {
  /** The balance of `address`, loaded through `connection`. */
  balance: (connection: SolanaConnection, address: Address) =>
    ({
      queryKey: accountKeys.balance(connection.network, address),
      queryFn: async () => (await api()).getBalance(connection, address),
      // Show a failed load's error right away instead of retrying, as route
      // loaders do. Why:
      // docs/template/decisions/T0026-server-state-with-tanstack-query.md
      retry: false,
    }) satisfies QueryExecuteOptions<Lamports>,

  /**
   * The balance of the address a user typed, such as a recipient's, which is
   * null while the text is not an address: then it sends no request. It reads
   * the same cache entry as `balance`, so invalidating an address's balance
   * reloads it in both queries.
   */
  typedAddressBalance: (
    connection: SolanaConnection,
    address: Address | null,
  ) =>
    ({
      queryKey: accountKeys.balance(connection.network, address),
      queryFn: address
        ? async () => (await api()).getBalance(connection, address)
        : skipToken,
      retry: false,
    }) satisfies QueryExecuteOptions<Lamports>,

  /**
   * The transactions of `address` and of its token accounts, newest first,
   * 5 a page: `fetchNextPage` adds the next 5. The first page loads the
   * tokens through `tokens` to learn the token accounts, or takes them from
   * its cache. Each row's details come from `transfer`. A page asks every
   * address at once, which public devnet may refuse with HTTP 429, so a
   * refused page retries as `transfer` does.
   */
  transactions: (connection: SolanaConnection, address: Address) => {
    const firstPage: TransactionCursor | null = null;
    return {
      queryKey: accountKeys.transactions(connection.network, address),
      queryFn: async ({ client, pageParam }) => {
        const { firstTransactionCursor, getTransactionPage } = await api();
        const cursor =
          pageParam ??
          firstTransactionCursor([
            address,
            ...(
              await client.query({
                ...accountQueries.tokens(connection, address),
                // The cached tokens, if any, unless they were invalidated, as
                // after a send: a new token account then joins the list.
                staleTime: Infinity,
              })
            ).map(({ source }) => source),
          ]);
        return getTransactionPage(connection, cursor);
      },
      initialPageParam: firstPage,
      getNextPageParam: (lastPage) => lastPage.next,
      ...retryWhenRateLimited,
    } satisfies InfiniteQueryExecuteOptions<
      TransactionPage,
      Error,
      InfiniteData<TransactionPage, TransactionCursor | null>,
      ReturnType<typeof accountKeys.transactions>,
      TransactionCursor | null
    >;
  },

  /**
   * What the transaction `signature` did to `address`. A finished
   * transaction never changes, so it never reloads, not even when the window
   * regains focus, unless the RPC didn't have it yet (null). A list loads
   * several at once, which public devnet may refuse with HTTP 429, so a
   * refused one retries after 1, 2, then 4 seconds; any other error shows at
   * once.
   */
  transfer: (
    connection: SolanaConnection,
    address: Address,
    signature: Signature,
  ) =>
    ({
      queryKey: accountKeys.transfer(connection.network, address, signature),
      queryFn: async () =>
        (await api()).getTransfer(connection, address, signature),
      staleTime: ({ state }) => (state.data === null ? 0 : Infinity),
      ...retryWhenRateLimited,
    }) satisfies QueryExecuteOptions<Transfer | null>,

  /**
   * The tokens that `address` holds, the ones the app knows first, then each
   * group sorted by mint address.
   */
  tokens: (connection: SolanaConnection, address: Address) =>
    ({
      queryKey: accountKeys.tokens(connection.network, address),
      queryFn: async () => (await api()).getTokenHoldings(connection, address),
      retry: false,
    }) satisfies QueryExecuteOptions<readonly TokenHolding[]>,
};
