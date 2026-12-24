import { useState, type ReactNode } from 'react';
import type { Decorator } from '@storybook/react-vite';
import {
  address,
  createSolanaRpcFromTransport,
  type RpcTransport,
} from '@solana/kit';
import { ClientProvider } from '@solana/react';
import {
  QueryClient,
  QueryClientProvider,
  type InfiniteData,
} from '@tanstack/react-query';
import {
  accountKeys,
  type RecentTransaction,
  type SolanaConnection,
  type TransactionCursor,
  type TransactionPage,
  type Transfer,
} from '@repo/core';
import { mockConnection } from '@repo/core/mocks/connection';
import { createWalletClient } from '@repo/web/lib/wallet/client.ts';

/** The account whose data `withFakeData` provides. */
export const FAKE_ACCOUNT = address(
  'GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp',
);

/** One transaction of `FAKE_ACCOUNT`. */
export interface FakeTransaction extends RecentTransaction {
  /** What it did. Left out, the component asks the fake RPC for it. */
  readonly transfer?: Transfer;
}

interface FakeData {
  readonly transactions: readonly FakeTransaction[];
  /**
   * How the RPC treats a request for anything not given here: it never
   * answers, so the component keeps loading, or it refuses.
   */
  readonly rpc?: 'never answers' | 'refuses';
}

function fakeConnection(rpc: FakeData['rpc']): SolanaConnection {
  const transport: RpcTransport = () =>
    rpc === 'refuses'
      ? Promise.reject(new Error('The fake RPC refuses every request.'))
      : new Promise(() => {});
  return {
    ...mockConnection('devnet'),
    transport,
    rpc: createSolanaRpcFromTransport(transport),
  };
}

function createFakeClients({ transactions, rpc }: FakeData) {
  const connection = fakeConnection(rpc);
  const queryClient = new QueryClient({
    // Without it, a component reloads the data given here when it mounts.
    defaultOptions: { queries: { staleTime: Infinity } },
  });
  // Typed, because the key alone doesn't tell TypeScript what it holds.
  const loadedPages: InfiniteData<TransactionPage, TransactionCursor | null> = {
    pages: [{ transactions, next: null }],
    pageParams: [null],
  };
  queryClient.setQueryData(
    accountKeys.transactions(connection.network, FAKE_ACCOUNT),
    loadedPages,
  );
  for (const { signature, transfer } of transactions) {
    if (transfer)
      queryClient.setQueryData(
        accountKeys.transfer(connection.network, FAKE_ACCOUNT, signature),
        transfer,
      );
  }
  return { queryClient, walletClient: createWalletClient(connection) };
}

function FakeDataProvider({
  data,
  children,
}: {
  data: FakeData;
  children: ReactNode;
}) {
  const [{ queryClient, walletClient }] = useState(() =>
    createFakeClients(data),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <ClientProvider client={walletClient}>{children}</ClientProvider>
    </QueryClientProvider>
  );
}

/**
 * Lets a story render a `@repo/web` component that loads its own data: the
 * component finds `data` already loaded, and no request reaches a network.
 * @example
 * decorators: [withFakeData({ transactions: [] })] // "No transactions yet."
 */
export function withFakeData(data: FakeData): Decorator {
  return (Story) => (
    <FakeDataProvider data={data}>
      <Story />
    </FakeDataProvider>
  );
}
