/**
 * TanStack Query definitions for NFTs, used as the wallet's are
 * (../account/queries.ts): `useQuery(nftQueries.page(connection, address, 1))`
 * in React.
 */

import type { QueryExecuteOptions } from '@tanstack/query-core';
import type { Address } from '@solana/kit';
import type { SolanaConnection } from '../solana/connection';
import type { SolanaNetwork } from '../solana/networks';
import type { NftPage } from './nft';

/** Query keys, so every client caches and invalidates the same entries. */
export const nftKeys = {
  /** Page `page` of the NFTs of `address`: `['nfts', 'devnet', '7xKX…', 1]`. */
  page: (network: SolanaNetwork, address: Address, page: number) =>
    ['nfts', network, address, page] as const,
};

// import(): a client's startup code may import these definitions, and a
// static import would bring in the RPC code and Kit with them.
const api = () => import('./api');

export const nftQueries = {
  /**
   * Page `page` of the NFTs that `address` holds, counted from 1. Only
   * networks where `hasNfts` is true answer it.
   */
  page: (connection: SolanaConnection, address: Address, page: number) =>
    ({
      queryKey: nftKeys.page(connection.network, address, page),
      queryFn: async () => (await api()).getNfts(connection, address, page),
      // As the wallet's queries: show a failed load's error at once.
      retry: false,
    }) satisfies QueryExecuteOptions<NftPage>,
};
