import {
  address,
  SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR,
  SolanaError,
} from '@solana/kit';
import { configureLogging, type LogRecord } from '@repo/commons';
import { http, HttpResponse } from 'msw';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';
import { USDC_MINT } from '../../__test__/usdc';
import { createServer } from '../../mocks/msw-node';
import { getBalance, getRecentTransactions, getTokenHoldings } from '../api';
import {
  resetBalances,
  resetTokens,
  resetTransactions,
  failRpcMethod,
  tokenAccountAddress,
} from '../../mocks/handlers';
import { realConnection } from '../../solana/connection';

const RPC_URL = 'http://localhost/rpc/devnet';
const TESTNET_RPC_URL = 'http://localhost/rpc/testnet';
const DEVNET = realConnection('devnet', RPC_URL);
const TESTNET = realConnection('testnet', TESTNET_RPC_URL);
const ACCOUNT = address('9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM');
const server = createServer({
  rpcUrls: { devnet: RPC_URL, testnet: TESTNET_RPC_URL },
});

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  resetBalances();
  resetTransactions();
  resetTokens();
});
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('getBalance', () => {
  it('returns the sample 1.5 SOL for an account the mock has no balance for', async () => {
    expect(await getBalance(DEVNET, ACCOUNT)).toBe(1_500_000_000n);
  });

  it('returns the balance the mock was given for the account', async () => {
    resetBalances({ [ACCOUNT]: 42n });

    expect(await getBalance(DEVNET, ACCOUNT)).toBe(42n);
  });

  it('returns the balance the mock was given for the account on that network', async () => {
    resetBalances({ [ACCOUNT]: 42n }, { testnet: { [ACCOUNT]: 7n } });

    expect(await getBalance(DEVNET, ACCOUNT)).toBe(42n);
    expect(await getBalance(TESTNET, ACCOUNT)).toBe(7n);
  });

  it('throws when the RPC replies with an HTTP error', async () => {
    server.use(
      http.post(RPC_URL, () => new HttpResponse(null, { status: 500 }), {
        once: true,
      }),
    );

    await expect(getBalance(DEVNET, ACCOUNT)).rejects.toThrow(SolanaError);
  });

  it('throws when the RPC replies with a JSON-RPC error', async () => {
    server.use(
      http.post(
        RPC_URL,
        () =>
          HttpResponse.json({
            jsonrpc: '2.0',
            id: 0,
            error: { code: -32005, message: 'Node is behind' },
          }),
        { once: true },
      ),
    );

    await expect(getBalance(DEVNET, ACCOUNT)).rejects.toThrow(SolanaError);
  });
});

const SIGNATURE =
  '5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW';

describe('getRecentTransactions', () => {
  it('returns the three sample transactions for an account the mock has none for', async () => {
    const listed = await getRecentTransactions(DEVNET, ACCOUNT);

    expect(listed).toHaveLength(3);
    expect(listed.map(({ failed }) => failed)).toEqual([false, true, false]);
  });

  it('returns the time, signature and failure the mock was given', async () => {
    resetTransactions({
      [ACCOUNT]: [
        { signature: SIGNATURE, blockTime: 1_764_756_000 },
        { signature: SIGNATURE, blockTime: null, failed: true },
      ],
    });

    const listed = await getRecentTransactions(DEVNET, ACCOUNT);

    expect(listed).toEqual([
      {
        signature: SIGNATURE,
        time: Date.parse('2025-12-03T10:00:00Z'),
        failed: false,
      },
      { signature: SIGNATURE, time: null, failed: true },
    ]);
  });

  it('returns the transactions the mock was given for the account on that network', async () => {
    resetTransactions({}, { testnet: { [ACCOUNT]: [] } });

    expect(await getRecentTransactions(DEVNET, ACCOUNT)).toHaveLength(3);
    expect(await getRecentTransactions(TESTNET, ACCOUNT)).toEqual([]);
  });

  it('returns at most the newest 10', async () => {
    resetTransactions({
      [ACCOUNT]: Array.from({ length: 12 }, (_, index) => ({
        signature: SIGNATURE,
        blockTime: 1_764_756_000 - index,
      })),
    });

    const listed = await getRecentTransactions(DEVNET, ACCOUNT);

    expect(listed).toHaveLength(10);
    expect(listed[0]?.time).toBe(Date.parse('2025-12-03T10:00:00Z'));
  });

  it('throws when the RPC replies with an HTTP error', async () => {
    server.use(failRpcMethod(RPC_URL, 'getSignaturesForAddress'));

    await expect(getRecentTransactions(DEVNET, ACCOUNT)).rejects.toThrow(
      SolanaError,
    );
  });
});

const OTHER_MINT = address('So11111111111111111111111111111111111111112');
const THIRD_MINT = address('Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB');

describe('getTokenHoldings', () => {
  it('returns the two sample tokens for an account the mock has none for', async () => {
    const listed = await getTokenHoldings(DEVNET, ACCOUNT);

    expect(listed).toEqual([
      {
        source: await tokenAccountAddress(ACCOUNT, USDC_MINT),
        mint: USDC_MINT,
        decimals: 6,
        amount: 12_500_000n,
        info: { name: 'USD Coin', symbol: 'USDC', logo: 'usdc' },
      },
      expect.objectContaining({ decimals: 9, amount: 250_000_000n }),
    ]);
  });

  it('returns each token the mock was given, sorted by mint', async () => {
    resetTokens({
      [ACCOUNT]: [
        { mint: USDC_MINT, amount: 1_000_000n, decimals: 6 },
        { mint: OTHER_MINT, amount: 0n, decimals: 2 },
        { mint: THIRD_MINT, amount: 7n, decimals: 0 },
      ],
    });

    const listed = await getTokenHoldings(DEVNET, ACCOUNT);

    expect(listed.map(({ mint, amount }) => [mint, amount])).toEqual([
      [USDC_MINT, 1_000_000n],
      [THIRD_MINT, 7n],
      [OTHER_MINT, 0n],
    ]);
  });

  it('returns the tokens the mock was given for the account on that network', async () => {
    resetTokens({}, { testnet: { [ACCOUNT]: [] } });

    expect(await getTokenHoldings(DEVNET, ACCOUNT)).toHaveLength(2);
    expect(await getTokenHoldings(TESTNET, ACCOUNT)).toEqual([]);
  });

  it('throws when the RPC replies with an HTTP error', async () => {
    server.use(failRpcMethod(RPC_URL, 'getTokenAccountsByOwner'));

    await expect(getTokenHoldings(DEVNET, ACCOUNT)).rejects.toThrow(
      SolanaError,
    );
  });
});

describe('logging', () => {
  let records: LogRecord[];
  beforeEach(() => {
    records = [];
    configureLogging({
      level: 'silent',
      levels: { 'core:account:api': 'debug' },
      appenders: [(record) => records.push(record)],
    });
  });
  // Back to vitest.setup.ts's level, even when a test fails before resetting.
  afterEach(() => configureLogging({ level: 'silent' }));

  const lines = () =>
    records.map(({ level, name, args }) => [level, name, ...args]);

  it('logs the start and end of a balance load as debug, without the address', async () => {
    await getBalance(DEVNET, ACCOUNT);

    expect(lines()).toEqual([
      ['debug', 'core:account:api', 'loading balance'],
      ['debug', 'core:account:api', 'loaded balance'],
    ]);
  });

  it('logs how many transactions loaded, without their signatures', async () => {
    await getRecentTransactions(DEVNET, ACCOUNT);

    expect(lines()).toEqual([
      ['debug', 'core:account:api', 'loading recent transactions'],
      ['debug', 'core:account:api', 'loaded recent transactions', 3],
    ]);
  });

  it('logs a failed request as an error with the RPC method and only Kit error code', async () => {
    server.use(failRpcMethod(RPC_URL, 'getBalance'));

    await getBalance(DEVNET, ACCOUNT).catch(() => {});

    expect(lines()).toEqual([
      ['debug', 'core:account:api', 'loading balance'],
      [
        'error',
        'core:account:api',
        'getBalance failed',
        `SolanaError #${SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR}`,
      ],
    ]);
  });
});
