/**
 * TanStack Query definitions for the account's data: plain objects every
 * client passes to its own `QueryClient`, such as
 * `useQuery(accountQueries.balance(connection, address))` in React or
 * `client.query(accountQueries.balance(connection, address))` in a CLI.
 * Each takes one network's connection, and its key names that network, so a
 * cached answer always belongs to the network it was loaded from.
 */

import { skipToken, type QueryExecuteOptions } from '@tanstack/query-core';
import type { Address, Lamports } from '@solana/kit';
import type { SolanaConnection } from '../solana/connection';
import type { SolanaNetwork } from '../solana/networks';
import type { RecentTransaction } from './api';
import type { TokenHolding } from './token-holding';

/** Query keys, so every client caches and invalidates the same entries. */
export const accountKeys = {
  /** The balance of `address`, such as `['balance', 'devnet', '7xKX…']`. */
  balance: (network: SolanaNetwork, address: Address | null) =>
    ['balance', network, address] as const,
  /** The newest transactions of `address`. */
  transactions: (network: SolanaNetwork, address: Address) =>
    ['transactions', network, address] as const,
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

  /** The newest transactions of `address`, newest first. */
  recentTransactions: (connection: SolanaConnection, address: Address) =>
    ({
      queryKey: accountKeys.transactions(connection.network, address),
      queryFn: async () =>
        (await api()).getRecentTransactions(connection, address),
      retry: false,
    }) satisfies QueryExecuteOptions<readonly RecentTransaction[]>,

  /** The tokens that `address` holds, sorted by mint address. */
  tokens: (connection: SolanaConnection, address: Address) =>
    ({
      queryKey: accountKeys.tokens(connection.network, address),
      queryFn: async () => (await api()).getTokenHoldings(connection, address),
      retry: false,
    }) satisfies QueryExecuteOptions<readonly TokenHolding[]>,
};
