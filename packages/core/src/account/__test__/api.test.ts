import {
  address,
  getBase58Decoder,
  signature as toSignature,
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
import {
  firstTransactionCursor,
  getBalance,
  getTokenHoldings,
  getTransactionPage,
  getTransfer,
} from '../api';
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

const SIGNATURE = toSignature(
  '5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW',
);
const COUNTERPARTY = address('GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp');

// A distinct valid signature for each `index`: 64 bytes of it in base58.
function signatureNumber(index: number) {
  return toSignature(getBase58Decoder().decode(new Uint8Array(64).fill(index)));
}

// `count` transactions, newest first, one second apart from `newest`.
function transactionsFrom(first: number, count: number, newest: number) {
  return Array.from({ length: count }, (_, at) => ({
    signature: signatureNumber(first + at),
    blockTime: newest - at,
  }));
}

// The first page of the account's transactions, its token accounts' included.
async function firstPage(connection = DEVNET) {
  const tokenAccounts = (await getTokenHoldings(connection, ACCOUNT)).map(
    ({ source }) => source,
  );
  return getTransactionPage(
    connection,
    firstTransactionCursor([ACCOUNT, ...tokenAccounts]),
  );
}

describe('getTransactionPage', () => {
  it('returns the three samples, the token received among them, for an account the mock has none for', async () => {
    const { transactions, next } = await firstPage();

    expect(transactions.map(({ failed }) => failed)).toEqual([
      false,
      true,
      false,
    ]);
    expect(next).toBeNull();
  });

  it('leaves out a token received when it reads only the wallet', async () => {
    const page = await getTransactionPage(
      DEVNET,
      firstTransactionCursor([ACCOUNT]),
    );

    expect(page.transactions).toHaveLength(2);
  });

  it('returns the time, signature and failure the mock was given', async () => {
    resetTransactions({
      [ACCOUNT]: [
        { signature: SIGNATURE, blockTime: 1_764_756_000 },
        { signature: signatureNumber(1), blockTime: null, failed: true },
      ],
    });

    const { transactions } = await firstPage();

    expect(transactions).toEqual([
      {
        signature: SIGNATURE,
        time: Date.parse('2025-12-03T10:00:00Z'),
        failed: false,
      },
      { signature: signatureNumber(1), time: null, failed: true },
    ]);
  });

  it('returns the transactions the mock was given for the account on that network', async () => {
    resetTransactions({}, { testnet: { [ACCOUNT]: [] } });

    expect((await firstPage()).transactions).toHaveLength(3);
    expect((await firstPage(TESTNET)).transactions).toEqual([]);
  });

  it('pages through 12 transactions 5 at a time, newest first, each once', async () => {
    const given = transactionsFrom(1, 12, 1_764_756_000);
    resetTransactions({ [ACCOUNT]: given });

    const pages = [await firstPage()];
    for (let next = pages[0]?.next; next; next = pages.at(-1)?.next)
      pages.push(await getTransactionPage(DEVNET, next));

    expect(pages.map(({ transactions }) => transactions.length)).toEqual([
      5, 5, 2,
    ]);
    expect(
      pages.flatMap(({ transactions }) =>
        transactions.map(({ signature }) => signature),
      ),
    ).toEqual(given.map(({ signature }) => signature));
  });

  it('merges the tokens received into the wallet list by time', async () => {
    const usdc = { mint: USDC_MINT, decimals: 6 };
    resetTransactions({
      [ACCOUNT]: [
        { signature: signatureNumber(1), blockTime: 300 },
        {
          signature: signatureNumber(2),
          blockTime: 200,
          transfer: {
            direction: 'received',
            amount: 1n,
            counterparty: COUNTERPARTY,
            token: usdc,
          },
        },
        { signature: signatureNumber(3), blockTime: 100 },
      ],
    });

    const { transactions } = await firstPage();

    expect(transactions.map(({ signature }) => signature)).toEqual([
      signatureNumber(1),
      signatureNumber(2),
      signatureNumber(3),
    ]);
  });

  it('pages to tokens received that are all older than the first page', async () => {
    const usdcReceived = (signatureIndex: number, blockTime: number) => ({
      signature: signatureNumber(signatureIndex),
      blockTime,
      transfer: {
        direction: 'received' as const,
        amount: 1n,
        counterparty: COUNTERPARTY,
        token: { mint: USDC_MINT, decimals: 6 },
      },
    });
    const given = [
      ...transactionsFrom(1, 6, 1000),
      usdcReceived(7, 500),
      usdcReceived(8, 499),
    ];
    resetTransactions({ [ACCOUNT]: given });

    const pages = [await firstPage()];
    for (let next = pages[0]?.next; next; next = pages.at(-1)?.next)
      pages.push(await getTransactionPage(DEVNET, next));

    expect(pages.map(({ transactions }) => transactions.length)).toEqual([
      5, 3,
    ]);
    expect(
      pages.flatMap(({ transactions }) =>
        transactions.map(({ signature }) => signature),
      ),
    ).toEqual(given.map(({ signature }) => signature));
  });

  it('throws when the RPC replies with an HTTP error', async () => {
    server.use(failRpcMethod(RPC_URL, 'getSignaturesForAddress'));

    await expect(firstPage()).rejects.toThrow(SolanaError);
  });
});

describe('getTransfer', () => {
  it('returns a SOL send without the fee, and its recipient', async () => {
    resetTransactions({
      [ACCOUNT]: [
        {
          signature: SIGNATURE,
          blockTime: 1,
          transfer: {
            direction: 'sent',
            amount: 4_100_000n,
            counterparty: COUNTERPARTY,
          },
        },
      ],
    });

    expect(await getTransfer(DEVNET, ACCOUNT, SIGNATURE)).toEqual({
      kind: 'sent',
      change: -4_100_000n,
      token: null,
      counterparty: COUNTERPARTY,
    });
  });

  it('returns a known token received with its name, and its sender', async () => {
    resetTransactions({
      [ACCOUNT]: [
        {
          signature: SIGNATURE,
          blockTime: 1,
          transfer: {
            direction: 'received',
            amount: 12_500_000n,
            counterparty: COUNTERPARTY,
            token: { mint: USDC_MINT, decimals: 6 },
          },
        },
      ],
    });

    expect(await getTransfer(DEVNET, ACCOUNT, SIGNATURE)).toEqual({
      kind: 'received',
      change: 12_500_000n,
      token: {
        mint: USDC_MINT,
        decimals: 6,
        info: { name: 'USD Coin', symbol: 'USDC', logo: 'usdc' },
      },
      counterparty: COUNTERPARTY,
    });
  });

  it('returns a failed send as other, with the fee it cost', async () => {
    resetTransactions({
      [ACCOUNT]: [
        {
          signature: SIGNATURE,
          blockTime: 1,
          failed: true,
          transfer: {
            direction: 'sent',
            amount: 4_100_000n,
            counterparty: COUNTERPARTY,
          },
        },
      ],
    });

    expect(await getTransfer(DEVNET, ACCOUNT, SIGNATURE)).toEqual({
      kind: 'other',
      change: -5000n,
      token: null,
      counterparty: null,
    });
  });

  it('returns null for a transaction the RPC does not have', async () => {
    expect(await getTransfer(DEVNET, ACCOUNT, SIGNATURE)).toBeNull();
  });

  it('throws when the RPC replies with an HTTP error', async () => {
    server.use(failRpcMethod(RPC_URL, 'getTransaction'));

    await expect(getTransfer(DEVNET, ACCOUNT, SIGNATURE)).rejects.toThrow(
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

  it('returns the tokens the app knows first, even when an unknown mint sorts before them', async () => {
    const earlyMint = address('11111111111111111111111111111111');
    resetTokens({
      [ACCOUNT]: [
        { mint: earlyMint, amount: 1n, decimals: 0 },
        { mint: USDC_MINT, amount: 1_000_000n, decimals: 6 },
      ],
    });

    const listed = await getTokenHoldings(DEVNET, ACCOUNT);

    expect(listed.map(({ mint }) => mint)).toEqual([USDC_MINT, earlyMint]);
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

  it('logs how many addresses a page reads and how many transactions it loaded, without their signatures', async () => {
    await getTransactionPage(DEVNET, firstTransactionCursor([ACCOUNT]));

    expect(lines()).toEqual([
      ['debug', 'core:account:api', 'loading transactions', 1],
      ['debug', 'core:account:api', 'loaded transactions', 2],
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
