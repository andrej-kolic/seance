import { address, getBase58Decoder, signature } from '@solana/kit';
import {
  InfiniteQueryObserver,
  QueryClient,
  QueryObserver,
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
import { USDC_MINT } from '../../__test__/usdc';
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
const COUNTERPARTY = address('GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp');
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

  it('loads the transactions of the wallet and its token accounts, 5 a page', async () => {
    resetTransactions({
      [ACCOUNT]: Array.from({ length: 7 }, (_, at) => ({
        signature: signature(
          getBase58Decoder().decode(new Uint8Array(64).fill(at + 1)),
        ),
        blockTime: 1000 - at,
      })),
    });
    const observer = new InfiniteQueryObserver(
      client,
      accountQueries.transactions(DEVNET, ACCOUNT),
    );
    onTestFinished(observer.subscribe(() => {}));
    await vi.waitFor(() =>
      expect(observer.getCurrentResult().status).toBe('success'),
    );

    await observer.fetchNextPage();

    const { data, hasNextPage } = observer.getCurrentResult();
    expect(data?.pages.map(({ transactions }) => transactions.length)).toEqual([
      5, 2,
    ]);
    expect(hasNextPage).toBe(false);
    expect(
      client.getQueryData(accountKeys.tokens('devnet', ACCOUNT)),
    ).toHaveLength(2);
  });

  it('lists a new token account once the tokens are invalidated', async () => {
    resetTokens({ [ACCOUNT]: [] });
    resetTransactions({
      [ACCOUNT]: [
        {
          signature: signature('1'.repeat(64)),
          blockTime: 1000,
          transfer: {
            direction: 'received',
            amount: 1n,
            counterparty: COUNTERPARTY,
            token: { mint: USDC_MINT, decimals: 6 },
          },
        },
      ],
    });
    const query = accountQueries.transactions(DEVNET, ACCOUNT);
    const before = await client.infiniteQuery(query);
    resetTokens({ [ACCOUNT]: [{ mint: USDC_MINT, amount: 1n, decimals: 6 }] });

    await client.invalidateQueries({
      queryKey: accountKeys.tokens('devnet', ACCOUNT),
    });
    const after = await client.infiniteQuery(query);

    expect(before.pages[0]?.transactions).toHaveLength(0);
    expect(after.pages[0]?.transactions).toHaveLength(1);
  });

  it('retries a page the RPC refused with 429, and shows it once it loads', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    onTestFinished(() => void vi.useRealTimers());
    server.use(
      failRpcMethod(RPC_URL, 'getSignaturesForAddress', {
        once: true,
        status: 429,
      }),
    );
    const observer = new InfiniteQueryObserver(
      client,
      accountQueries.transactions(DEVNET, ACCOUNT),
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

  it('keeps a loaded transfer fresh, so it never reloads', async () => {
    const [sample] =
      (await client.infiniteQuery(accountQueries.transactions(DEVNET, ACCOUNT)))
        .pages[0]?.transactions ?? [];
    if (!sample) throw new Error('Expected a sample transaction');
    const observer = new QueryObserver(
      client,
      accountQueries.transfer(DEVNET, ACCOUNT, sample.signature),
    );
    onTestFinished(observer.subscribe(() => {}));

    await vi.waitFor(() =>
      expect(observer.getCurrentResult().data).toMatchObject({
        kind: 'received',
      }),
    );
    expect(observer.getCurrentResult().isStale).toBe(false);
  });

  it('retries a transfer the RPC refused with 429, and shows it once it loads', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    onTestFinished(() => void vi.useRealTimers());
    server.use(
      failRpcMethod(RPC_URL, 'getTransaction', { once: true, status: 429 }),
    );
    const observer = new QueryObserver(
      client,
      accountQueries.transfer(DEVNET, ACCOUNT, signature('1'.repeat(64))),
    );
    onTestFinished(observer.subscribe(() => {}));
    await vi.waitFor(() =>
      expect(observer.getCurrentResult().failureCount).toBe(1),
    );

    await vi.advanceTimersByTimeAsync(1000);

    await vi.waitFor(() =>
      expect(observer.getCurrentResult()).toMatchObject({
        status: 'success',
        data: null,
      }),
    );
  });

  it('shows a transfer failure other than 429 at once', async () => {
    server.use(failRpcMethod(RPC_URL, 'getTransaction', { once: true }));
    const observer = new QueryObserver(
      client,
      accountQueries.transfer(DEVNET, ACCOUNT, signature('1'.repeat(64))),
    );
    onTestFinished(observer.subscribe(() => {}));

    await vi.waitFor(() =>
      expect(observer.getCurrentResult().status).toBe('error'),
    );
  });

  it('reloads a transfer the RPC did not have yet', async () => {
    const missing = signature('1'.repeat(64));
    const observer = new QueryObserver(
      client,
      accountQueries.transfer(DEVNET, ACCOUNT, missing),
    );
    onTestFinished(observer.subscribe(() => {}));

    await vi.waitFor(() =>
      expect(observer.getCurrentResult().status).toBe('success'),
    );
    expect(observer.getCurrentResult()).toMatchObject({
      data: null,
      isStale: true,
    });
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
