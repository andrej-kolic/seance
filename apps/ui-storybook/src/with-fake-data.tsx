import {
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { Decorator } from '@storybook/react-vite';
import {
  address,
  createSolanaRpcFromTransport,
  createSolanaRpcSubscriptionsFromTransport,
  lamports,
  SOLANA_ERROR__RPC_SUBSCRIPTIONS__CHANNEL_FAILED_TO_CONNECT,
  SolanaError,
  type Address,
  type RpcSubscriptionsTransport,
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
  transferQueries,
  type RecentTransaction,
  type SolanaConnection,
  type SolRecipient,
  type TokenHolding,
  type TransactionCursor,
  type TransactionPage,
  type Transfer,
} from '@repo/core';
import { mockConnection } from '@repo/core/mocks/connection';
import {
  DEMO_WALLET_KEY,
  FAKE_WALLET_NAME,
  installFakeWallet,
} from '@repo/core/mocks/fake-wallet';
import {
  createWalletClient,
  type UiWalletAccount,
  type WalletClient,
} from '@repo/web/lib/wallet/client.ts';
import { useWalletClient } from '@repo/web/lib/wallet/hooks/use-wallet-client.ts';

/** The account whose data `withFakeData` provides, and its wallet connects. */
export const FAKE_ACCOUNT = address(DEMO_WALLET_KEY.address);

/** One transaction of `FAKE_ACCOUNT`. */
export interface FakeTransaction extends RecentTransaction {
  /** What it did. Left out, the component asks the fake RPC for it. */
  readonly transfer?: Transfer;
}

type FakeWalletOptions = Partial<
  Omit<Parameters<typeof installFakeWallet>[0], 'name'>
>;

/**
 * How the fake RPC treats a request: it answers from core's fake ledger, where
 * every account holds 1.5 SOL, it never answers, so the component keeps
 * waiting, or it refuses.
 */
type RpcBehavior = 'answers' | 'never answers' | 'refuses';

interface FakeData {
  /** Left out, the component asks the fake RPC for them. */
  readonly transactions?: readonly FakeTransaction[];
  /** Left out, the component asks the fake RPC for them. */
  readonly tokens?: readonly TokenHolding[];
  /**
   * Connects a wallet that behaves this way, such as `{ refuseSign: true }`;
   * `{}` approves everything. Left out, no wallet is connected.
   */
  readonly wallet?: FakeWalletOptions;
  /** An address that never held SOL and has no transactions. */
  readonly unusedRecipient?: Address;
  /**
   * What happens to a request for anything not given here. `never answers`
   * when left out.
   */
  readonly rpc?: RpcBehavior;
  /**
   * What happens to the wait for a send's confirmation, which comes after the
   * network took the send. `answers` when left out.
   */
  readonly confirmation?: RpcBehavior;
}

function fakeTransport(rpc: Exclude<RpcBehavior, 'answers'>): RpcTransport {
  return () =>
    rpc === 'refuses'
      ? Promise.reject(new Error('The fake RPC refuses every request.'))
      : new Promise(() => {});
}

function fakeSubscriptionsTransport(
  confirmation: Exclude<RpcBehavior, 'answers'>,
): RpcSubscriptionsTransport {
  return () =>
    confirmation === 'refuses'
      ? // Kit's own error: core tells by it that the send may still land.
        Promise.reject(
          new SolanaError(
            SOLANA_ERROR__RPC_SUBSCRIPTIONS__CHANNEL_FAILED_TO_CONNECT,
            { errorEvent: new Event('error') },
          ),
        )
      : new Promise(() => {});
}

function fakeConnection({
  rpc = 'never answers',
  confirmation = 'answers',
}: FakeData): SolanaConnection {
  let connection = mockConnection('devnet');
  if (rpc !== 'answers') {
    const transport = fakeTransport(rpc);
    connection = {
      ...connection,
      transport,
      rpc: createSolanaRpcFromTransport(transport),
    };
  }
  if (confirmation !== 'answers') {
    connection = {
      ...connection,
      rpcSubscriptions: createSolanaRpcSubscriptionsFromTransport(
        fakeSubscriptionsTransport(confirmation),
      ),
    };
  }
  return connection;
}

function createFakeClients(data: FakeData) {
  const { transactions, tokens, unusedRecipient } = data;
  const connection = fakeConnection(data);
  const queryClient = new QueryClient({
    // Without it, a component reloads the data given here when it mounts.
    defaultOptions: { queries: { staleTime: Infinity } },
  });
  if (transactions) {
    // Typed, because the key alone doesn't tell TypeScript what it holds.
    const loadedPages: InfiniteData<TransactionPage, TransactionCursor | null> =
      {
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
  }
  if (tokens) {
    queryClient.setQueryData(
      accountKeys.tokens(connection.network, FAKE_ACCOUNT),
      tokens,
    );
  }
  if (unusedRecipient) {
    const facts: SolRecipient = {
      balance: lamports(0n),
      isWallet: true,
      isUnused: true,
    };
    queryClient.setQueryData(
      transferQueries.solRecipient(connection, unusedRecipient).queryKey,
      facts,
    );
  }
  return { queryClient, walletClient: createWalletClient(connection) };
}

let walletCount = 0;

// Returns a function that removes the wallet from the page.
function connectFakeWallet(
  walletClient: WalletClient,
  options: FakeWalletOptions,
): () => void {
  // A docs page renders every story at once, and each client lists the wallets
  // of them all, so the name tells this story's wallet from the others.
  walletCount += 1;
  const name = `${FAKE_WALLET_NAME} ${walletCount}`;
  const uninstall = installFakeWallet({
    key: DEMO_WALLET_KEY,
    ...options,
    name,
  });
  const wallet = walletClient.wallet
    .getState()
    .wallets.find((listed) => listed.name === name);
  if (!wallet) {
    uninstall();
    throw new Error(`The wallet client does not list "${name}".`);
  }
  void walletClient.wallet.connect(wallet);
  return uninstall;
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
  const { wallet } = data;
  useEffect(
    () => (wallet ? connectFakeWallet(walletClient, wallet) : undefined),
    [walletClient, wallet],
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
 * Why: docs/decisions/0020-storybook-shows-web-components-with-fake-data.md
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

/**
 * The account of the wallet `withFakeData` connects, for a component that takes
 * it as a prop; `undefined` until the wallet has connected.
 */
export function useFakeWalletAccount(): UiWalletAccount | undefined {
  const { wallet } = useWalletClient();
  return useSyncExternalStore(
    wallet.subscribe,
    () => wallet.getState().connected?.account,
  );
}
