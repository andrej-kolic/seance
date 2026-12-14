/**
 * TanStack Query definitions for what a send needs to know before it signs:
 * fees, minimum balances and the recipient check. Plain objects every client
 * passes to its own `QueryClient`, as `../account/queries.ts` describes.
 */

import { skipToken, type QueryExecuteOptions } from '@tanstack/query-core';
import type { Address, Lamports } from '@solana/kit';
import type { TokenHolding } from '../account/token-holding';
import type { SolanaConnection } from '../solana/connection';
import type { SolanaNetwork } from '../solana/networks';
import type { SolTransfer } from './sol-transfer';
import type { TokenRecipient, TokenTransfer } from './token-transfer';

/** Query keys, so every client caches and invalidates the same entries. */
export const transferKeys = {
  /** Every token recipient check on `network`, for any recipient and mint. */
  tokenRecipients: (network: SolanaNetwork) =>
    ['token-recipient', network] as const,
};

// import(): a client's startup code may import these definitions, and a
// static import would bring in the RPC code and Kit with them.
const api = () => import('./api');

export const transferQueries = {
  /**
   * The network fee of sending `transfer` from the address `from`. While
   * `transfer` is null, it sends no request.
   */
  solTransferFee: (
    connection: SolanaConnection,
    from: Address,
    transfer: SolTransfer | null,
  ) =>
    ({
      // The amount is a string here because TanStack Query turns keys into
      // JSON, and JSON can't hold a bigint.
      queryKey: [
        'sol-transfer-fee',
        connection.network,
        from,
        transfer?.destination,
        transfer?.amount.toString(),
      ],
      queryFn: transfer
        ? async () =>
            (await api()).getSolTransferFee(
              connection,
              from,
              transfer.destination,
              transfer.amount,
            )
        : skipToken,
      retry: false,
    }) satisfies QueryExecuteOptions<Lamports>,

  /**
   * The minimum balance a wallet account must keep on the network. Only an
   * account emptied completely may hold less.
   */
  rentExemptMinimum: (connection: SolanaConnection) =>
    ({
      queryKey: ['rent-exempt-minimum', connection.network],
      queryFn: async () => (await api()).getRentExemptMinimum(connection),
      retry: false,
    }) satisfies QueryExecuteOptions<Lamports>,

  /**
   * The network fee of sending `transfer` of `holding`'s token from the
   * address `from`. While `transfer` is null, it sends no request.
   */
  tokenTransferFee: (
    connection: SolanaConnection,
    from: Address,
    holding: TokenHolding,
    transfer: TokenTransfer | null,
  ) =>
    ({
      // The holding's amount is left out: the fee doesn't depend on it.
      queryKey: [
        'token-transfer-fee',
        connection.network,
        from,
        holding.source,
        holding.mint,
        holding.decimals,
        transfer?.recipient,
        transfer?.amount.toString(),
      ],
      queryFn: transfer
        ? async () =>
            (await api()).getTokenTransferFee(
              connection,
              from,
              holding,
              transfer,
            )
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
    connection: SolanaConnection,
    recipient: Address | null,
    mint: Address,
  ) =>
    ({
      queryKey: [
        ...transferKeys.tokenRecipients(connection.network),
        recipient,
        mint,
      ],
      queryFn: recipient
        ? async () =>
            (await api()).getTokenRecipient(connection, recipient, mint)
        : skipToken,
      retry: false,
    }) satisfies QueryExecuteOptions<TokenRecipient>,

  /**
   * What a new token account costs on the network, which a token send pays when
   * the recipient has no token account for the mint.
   */
  tokenAccountRent: (connection: SolanaConnection) =>
    ({
      queryKey: ['token-account-rent', connection.network],
      queryFn: async () => (await api()).getTokenAccountRent(connection),
      retry: false,
    }) satisfies QueryExecuteOptions<Lamports>,
};
