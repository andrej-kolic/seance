/**
 * TanStack Query definitions for NFTs, used as the wallet's are
 * (../account/queries.ts): `useInfiniteQuery(nftQueries.list(connection,
 * address))` in React.
 */

import type {
  InfiniteData,
  InfiniteQueryExecuteOptions,
} from '@tanstack/query-core';
import type { Address } from '@solana/kit';
import type { SolanaConnection } from '../solana/connection';
import type { SolanaNetwork } from '../solana/networks';
import type { NftPage } from './nft';

/** Query keys, so every client caches and invalidates the same entries. */
export const nftKeys = {
  /** The pages of the NFTs of `address`: `['nfts', 'devnet', '7xKX…']`. */
  list: (network: SolanaNetwork, address: Address) =>
    ['nfts', network, address] as const,
};

// import(): a client's startup code may import these definitions, and a
// static import would bring in the RPC code and Kit with them.
const api = () => import('./api');

export const nftQueries = {
  /**
   * The NFTs that `address` holds, a page at a time: `fetchNextPage` adds
   * the next page while the last one was full. Only networks where
   * `hasNfts` is true answer it. Loaded pages stay fresh for 5 minutes, so
   * returning to the window within that time sends no request.
   */
  list: (connection: SolanaConnection, address: Address) =>
    ({
      queryKey: nftKeys.list(connection.network, address),
      queryFn: async ({ pageParam }) =>
        (await api()).getNfts(connection, address, pageParam),
      initialPageParam: 1,
      getNextPageParam: (lastPage, _pages, lastPageParam) =>
        lastPage.hasNextPage ? lastPageParam + 1 : undefined,
      // A reload fetches every loaded page again, and each mainnet page
      // costs Helius credits (docs/decisions/0012-nfts-through-das.md).
      staleTime: 5 * 60 * 1000,
      // As the wallet's queries: show a failed load's error at once.
      retry: false,
    }) satisfies InfiniteQueryExecuteOptions<
      NftPage,
      Error,
      InfiniteData<NftPage, number>,
      ReturnType<typeof nftKeys.list>,
      number
    >,
};
