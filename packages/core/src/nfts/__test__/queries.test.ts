import { address } from '@solana/kit';
import {
  focusManager,
  InfiniteQueryObserver,
  QueryClient,
} from '@tanstack/query-core';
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
import { realConnection } from '../../solana/connection';
import { resetNfts } from '../mocks';
import { nftQueries } from '../queries';

const RPC_URL = 'http://localhost/rpc/devnet';
const DEVNET = realConnection('devnet', RPC_URL);
const ACCOUNT = address('9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM');
const FIVE_MINUTES = 5 * 60 * 1000;
const server = createServer({ rpcUrls: { devnet: RPC_URL } });
let client: QueryClient;

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  resetNfts();
  client = new QueryClient();
  // Mounting subscribes the client to window focus, as the app's provider does.
  client.mount();
});
afterEach(() => {
  server.resetHandlers();
  client.unmount();
  client.clear();
  focusManager.setFocused(undefined);
});
afterAll(() => server.close());

async function loadNfts() {
  const observer = new InfiniteQueryObserver(
    client,
    nftQueries.list(DEVNET, ACCOUNT),
  );
  onTestFinished(observer.subscribe(() => {}));
  await vi.waitFor(() =>
    expect(observer.getCurrentResult().status).toBe('success'),
  );
}

/** Switches away from the window and back; returns how many loads started. */
async function returnToTheWindow() {
  let loads = 0;
  const stopCounting = client.getQueryCache().subscribe((event) => {
    if (event.type === 'updated' && event.action.type === 'fetch') loads++;
  });
  // The client handles focus after a microtask; a reload starts inside it.
  const handled = vi.spyOn(client.getQueryCache(), 'onFocus');
  focusManager.setFocused(false);
  focusManager.setFocused(true);
  await vi.waitFor(() => expect(handled).toHaveBeenCalled());
  handled.mockRestore();
  stopCounting();
  return loads;
}

describe('nftQueries.list', () => {
  it('sendsNoRequest_whenTheWindowRegainsFocusWithin5Minutes', async () => {
    await loadNfts();

    expect(await returnToTheWindow()).toBe(0);
  });

  it('reloads_whenTheWindowRegainsFocusAfter5Minutes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    onTestFinished(() => void vi.useRealTimers());
    await loadNfts();
    vi.setSystemTime(Date.now() + FIVE_MINUTES + 1);

    expect(await returnToTheWindow()).toBe(1);
  });
});
