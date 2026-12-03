import {
  SOLANA_ERROR__JSON_RPC__INVALID_REQUEST,
  SOLANA_ERROR__JSON_RPC__METHOD_NOT_FOUND,
  SolanaError,
} from '@solana/kit';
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
import { failRpcMethod, resetBalances, resetTransactions } from '../mocks';
import { createServer } from '../../mocks/msw-node';
import { getBalance, getRecentTransactions } from '../api';

const RPC_URL = 'http://localhost/rpc/devnet';
const TESTNET_RPC_URL = 'http://localhost/rpc/testnet';
const ACCOUNT = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM';
const server = createServer({
  rpcUrls: { devnet: RPC_URL, testnet: TESTNET_RPC_URL },
});

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  resetBalances();
  resetTransactions();
});
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('getBalance', () => {
  it('returns the sample 1.5 SOL for an account the mock has no balance for', async () => {
    expect(await getBalance(RPC_URL, ACCOUNT)).toBe(1_500_000_000n);
  });

  it('returns the balance the mock was given for the account', async () => {
    resetBalances({ [ACCOUNT]: 42n });

    expect(await getBalance(RPC_URL, ACCOUNT)).toBe(42n);
  });

  it('returns the balance the mock was given for the account on that network', async () => {
    resetBalances({ [ACCOUNT]: 42n }, { testnet: { [ACCOUNT]: 7n } });

    expect(await getBalance(RPC_URL, ACCOUNT)).toBe(42n);
    expect(await getBalance(TESTNET_RPC_URL, ACCOUNT)).toBe(7n);
  });

  it('throws when the address is not a Solana address', async () => {
    await expect(getBalance(RPC_URL, 'not-an-address')).rejects.toThrow(
      SolanaError,
    );
  });

  it('throws when the RPC replies with an HTTP error', async () => {
    server.use(
      http.post(RPC_URL, () => new HttpResponse(null, { status: 500 }), {
        once: true,
      }),
    );

    await expect(getBalance(RPC_URL, ACCOUNT)).rejects.toThrow(SolanaError);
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

    await expect(getBalance(RPC_URL, ACCOUNT)).rejects.toThrow(SolanaError);
  });
});

const SIGNATURE =
  '5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW';

describe('getRecentTransactions', () => {
  it('returns the three sample transactions for an account the mock has none for', async () => {
    const listed = await getRecentTransactions(RPC_URL, ACCOUNT);

    expect(listed).toHaveLength(3);
    expect(listed.map(({ err }) => err !== null)).toEqual([false, true, false]);
  });

  it('returns the block time, signature and error the mock was given', async () => {
    resetTransactions({
      [ACCOUNT]: [
        { signature: SIGNATURE, blockTime: 1_764_756_000 },
        { signature: SIGNATURE, blockTime: null, failed: true },
      ],
    });

    const listed = await getRecentTransactions(RPC_URL, ACCOUNT);

    expect(listed).toMatchObject([
      { signature: SIGNATURE, blockTime: 1_764_756_000n, err: null },
      { signature: SIGNATURE, blockTime: null },
    ]);
    expect(listed[1]?.err).not.toBeNull();
  });

  it('returns the transactions the mock was given for the account on that network', async () => {
    resetTransactions({}, { testnet: { [ACCOUNT]: [] } });

    expect(await getRecentTransactions(RPC_URL, ACCOUNT)).toHaveLength(3);
    expect(await getRecentTransactions(TESTNET_RPC_URL, ACCOUNT)).toEqual([]);
  });

  it('returns at most the newest 10', async () => {
    resetTransactions({
      [ACCOUNT]: Array.from({ length: 12 }, (_, index) => ({
        signature: SIGNATURE,
        blockTime: 1_764_756_000 - index,
      })),
    });

    const listed = await getRecentTransactions(RPC_URL, ACCOUNT);

    expect(listed).toHaveLength(10);
    expect(listed[0]?.blockTime).toBe(1_764_756_000n);
  });

  it('throws when the address is not a Solana address', async () => {
    await expect(
      getRecentTransactions(RPC_URL, 'not-an-address'),
    ).rejects.toThrow(SolanaError);
  });

  it('throws when the RPC replies with an HTTP error', async () => {
    server.use(failRpcMethod(RPC_URL, 'getSignaturesForAddress'));

    await expect(getRecentTransactions(RPC_URL, ACCOUNT)).rejects.toThrow(
      SolanaError,
    );
  });
});

describe('failRpcMethod', () => {
  it('fails only its method, and with once only its first request', async () => {
    server.use(
      failRpcMethod(RPC_URL, 'getSignaturesForAddress', { once: true }),
    );

    expect(await getBalance(RPC_URL, ACCOUNT)).toBe(1_500_000_000n);
    await expect(getRecentTransactions(RPC_URL, ACCOUNT)).rejects.toThrow(
      SolanaError,
    );
    expect(await getRecentTransactions(RPC_URL, ACCOUNT)).toHaveLength(3);
  });
});

describe('the mocked RPC', () => {
  it('replies "Invalid request" to a body that is not JSON-RPC', async () => {
    const response = await fetch(RPC_URL, {
      method: 'POST',
      body: JSON.stringify({ id: 1, method: 'getBalance' }),
    });

    expect(await response.json()).toMatchObject({
      id: null,
      error: { code: SOLANA_ERROR__JSON_RPC__INVALID_REQUEST },
    });
  });

  it('replies "Method not found" to a method it does not support', async () => {
    const response = await fetch(RPC_URL, {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'getSlot',
        params: [],
      }),
    });

    expect(await response.json()).toMatchObject({
      id: 1,
      error: { code: SOLANA_ERROR__JSON_RPC__METHOD_NOT_FOUND },
    });
  });
});
