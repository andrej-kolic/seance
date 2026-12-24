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
import { failRpcMethod, resetBalances } from '../../mocks/handlers';
import { realConnection } from '../../solana/connection';
import { transferQueries } from '../queries';

const RPC_URL = 'http://localhost/rpc/devnet';
const DEVNET = realConnection('devnet', RPC_URL);
const RECIPIENT = address('GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp');
const server = createServer({ rpcUrls: { devnet: RPC_URL } });
let client: QueryClient;

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  resetBalances();
  client = new QueryClient();
});
afterEach(() => {
  server.resetHandlers();
  client.clear();
});
afterAll(() => server.close());

describe('transferQueries.solRecipient', () => {
  it('sends no request while the recipient is not an address yet', () => {
    const observer = new QueryObserver(
      client,
      transferQueries.solRecipient(DEVNET, null),
    );
    onTestFinished(observer.subscribe(() => {}));

    expect(observer.getCurrentResult()).toMatchObject({
      status: 'pending',
      fetchStatus: 'idle',
    });
  });

  it('retries a check the RPC refused with 429', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    onTestFinished(() => void vi.useRealTimers());
    server.use(
      failRpcMethod(RPC_URL, 'getAccountInfo', { once: true, status: 429 }),
    );
    const observer = new QueryObserver(
      client,
      transferQueries.solRecipient(DEVNET, RECIPIENT),
    );
    onTestFinished(observer.subscribe(() => {}));
    await vi.waitFor(() =>
      expect(observer.getCurrentResult().failureCount).toBe(1),
    );

    await vi.advanceTimersByTimeAsync(1000);

    await vi.waitFor(() =>
      expect(observer.getCurrentResult().status).toBe('success'),
    );
  });
});
