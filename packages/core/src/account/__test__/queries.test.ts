import { address } from '@solana/kit';
import { QueryClient, QueryObserver } from '@tanstack/query-core';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from 'vitest';
import { createServer } from '../../mocks/msw-node';
import { accountKeys, accountQueries } from '../queries';
import {
  resetBalances,
  resetTokens,
  resetTransactions,
  failRpcMethod,
} from '../../mocks/handlers';
import { realConnection } from '../../solana/connection';

const RPC_URL = 'http://localhost/rpc/devnet';
const DEVNET = realConnection('devnet', RPC_URL);
const ACCOUNT = address('9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM');
const server = createServer({ rpcUrls: { devnet: RPC_URL } });
let client: QueryClient;

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  resetBalances();
  resetTransactions();
  resetTokens();
  client = new QueryClient();
});
afterEach(() => {
  server.resetHandlers();
  client.clear();
});
afterAll(() => server.close());

describe('accountQueries', () => {
  it('loads the balance and caches it under accountKeys.balance', async () => {
    const balance = await client.query(accountQueries.balance(DEVNET, ACCOUNT));

    expect(balance).toBe(1_500_000_000n);
    expect(client.getQueryData(accountKeys.balance('devnet', ACCOUNT))).toBe(
      balance,
    );
  });

  it('shows a failed load at once instead of retrying it', async () => {
    server.use(failRpcMethod(RPC_URL, 'getBalance', { once: true }));
    const observer = new QueryObserver(
      client,
      accountQueries.balance(DEVNET, ACCOUNT),
    );
    onTestFinished(observer.subscribe(() => {}));

    await vi.waitFor(() =>
      expect(observer.getCurrentResult().status).toBe('error'),
    );
  });

  it('keeps the same transactions when a reload finds no change', async () => {
    const options = accountQueries.recentTransactions(DEVNET, ACCOUNT);
    const loaded = await client.query(options);

    await client.refetchQueries(
      { queryKey: options.queryKey },
      { throwOnError: true },
    );

    expect(loaded.length).toBeGreaterThan(0);
    expect(client.getQueryState(options.queryKey)?.dataUpdateCount).toBe(2);
    expect(client.getQueryData(options.queryKey)).toBe(loaded);
  });

  it('sends no request for a typed address that is not an address yet', () => {
    const observer = new QueryObserver(
      client,
      accountQueries.typedAddressBalance(DEVNET, null),
    );
    onTestFinished(observer.subscribe(() => {}));

    expect(observer.getCurrentResult()).toMatchObject({
      status: 'pending',
      fetchStatus: 'idle',
    });
  });
});
