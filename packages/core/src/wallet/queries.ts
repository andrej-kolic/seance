/**
 * TanStack Query definitions for the wallet's data: plain objects every client
 * passes to its own `QueryClient`, such as
 * `useQuery(walletQueries.balance(network, rpcUrl, address))` in React or
 * `client.query(walletQueries.balance(network, rpcUrl, address))` in a CLI.
 * Each takes the `network` and `rpcUrl` of the same wallet client, so a cached
 * answer always belongs to the network it was loaded from.
 */

import { skipToken, type QueryExecuteOptions } from '@tanstack/query-core';
import type { Address, Lamports } from '@solana/kit';
import type { RecentTransaction } from './api';
import type { SolanaNetwork } from './networks';
import type { SolTransfer } from './sol-transfer';
import type {
  TokenHolding,
  TokenRecipient,
  TokenTransfer,
} from './token-transfer';

/** Query keys, so every client caches and invalidates the same entries. */
export const walletKeys = {
  /** The balance of `address`, such as `['balance', 'devnet', '7xKX…']`. */
  balance: (network: SolanaNetwork, address: Address | null) =>
    ['balance', network, address] as const,
  /** The newest transactions of `address`. */
  transactions: (network: SolanaNetwork, address: Address) =>
    ['transactions', network, address] as const,
  /** The tokens that `address` holds. */
  tokens: (network: SolanaNetwork, address: Address) =>
    ['tokens', network, address] as const,
  /** Every token recipient check on `network`, for any recipient and mint. */
  tokenRecipients: (network: SolanaNetwork) =>
    ['token-recipient', network] as const,
};

// import(): a client's startup code may import these definitions, and a
// static import would bring in the RPC code and Kit with them.
const api = () => import('./api');

export const walletQueries = {
  /** The balance of `address` on `network`, loaded from `rpcUrl`. */
  balance: (network: SolanaNetwork, rpcUrl: string, address: Address) =>
    ({
      queryKey: walletKeys.balance(network, address),
      queryFn: async () => (await api()).getBalance(rpcUrl, address),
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
    network: SolanaNetwork,
    rpcUrl: string,
    address: Address | null,
  ) =>
    ({
      queryKey: walletKeys.balance(network, address),
      queryFn: address
        ? async () => (await api()).getBalance(rpcUrl, address)
        : skipToken,
      retry: false,
    }) satisfies QueryExecuteOptions<Lamports>,

  /** The newest transactions of `address`, newest first. */
  recentTransactions: (
    network: SolanaNetwork,
    rpcUrl: string,
    address: Address,
  ) =>
    ({
      queryKey: walletKeys.transactions(network, address),
      queryFn: async () => (await api()).getRecentTransactions(rpcUrl, address),
      retry: false,
    }) satisfies QueryExecuteOptions<readonly RecentTransaction[]>,

  /** The tokens that `address` holds, sorted by mint address. */
  tokens: (network: SolanaNetwork, rpcUrl: string, address: Address) =>
    ({
      queryKey: walletKeys.tokens(network, address),
      queryFn: async () =>
        (await api()).getTokenHoldings(rpcUrl, network, address),
      retry: false,
    }) satisfies QueryExecuteOptions<readonly TokenHolding[]>,

  /**
   * The network fee of sending `transfer` from the address `from`. While
   * `transfer` is null, it sends no request.
   */
  solTransferFee: (
    network: SolanaNetwork,
    rpcUrl: string,
    from: Address,
    transfer: SolTransfer | null,
  ) =>
    ({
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
        ? async () =>
            (await api()).getSolTransferFee(
              rpcUrl,
              from,
              transfer.destination,
              transfer.amount,
            )
        : skipToken,
      retry: false,
    }) satisfies QueryExecuteOptions<Lamports>,

  /**
   * The minimum balance a wallet account must keep on `network`. Only an
   * account emptied completely may hold less.
   */
  rentExemptMinimum: (network: SolanaNetwork, rpcUrl: string) =>
    ({
      queryKey: ['rent-exempt-minimum', network],
      queryFn: async () => (await api()).getRentExemptMinimum(rpcUrl),
      retry: false,
    }) satisfies QueryExecuteOptions<Lamports>,

  /**
   * The network fee of sending `transfer` of `holding`'s token from the
   * address `from`. While `transfer` is null, it sends no request.
   */
  tokenTransferFee: (
    network: SolanaNetwork,
    rpcUrl: string,
    from: Address,
    holding: TokenHolding,
    transfer: TokenTransfer | null,
  ) =>
    ({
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
        ? async () =>
            (await api()).getTokenTransferFee(rpcUrl, from, holding, transfer)
        : skipToken,
      retry: false,
    }) satisfies QueryExecuteOptions<Lamports>,

  /**
   * What the network says about `recipient` as the receiver of the token
   * `mint`: whether it is a token account instead of a wallet, and whether it
   * has its token account for the mint. While `recipient` is null, it sends no
   * request.
   */
  tokenRecipient: (
    network: SolanaNetwork,
    rpcUrl: string,
    recipient: Address | null,
    mint: Address,
  ) =>
    ({
      queryKey: [...walletKeys.tokenRecipients(network), recipient, mint],
      queryFn: recipient
        ? async () => (await api()).getTokenRecipient(rpcUrl, recipient, mint)
        : skipToken,
      retry: false,
    }) satisfies QueryExecuteOptions<TokenRecipient>,

  /**
   * What a new token account costs on `network`, which a token send pays when
   * the recipient has no token account for the mint.
   */
  tokenAccountRent: (network: SolanaNetwork, rpcUrl: string) =>
    ({
      queryKey: ['token-account-rent', network],
      queryFn: async () => (await api()).getTokenAccountRent(rpcUrl),
      retry: false,
    }) satisfies QueryExecuteOptions<Lamports>,
};
