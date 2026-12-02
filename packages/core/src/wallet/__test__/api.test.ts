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
import { resetBalances } from '../mocks';
import { createServer } from '../../mocks/msw-node';
import { getBalance } from '../api';

const RPC_URL = 'http://localhost/rpc/devnet';
const TESTNET_RPC_URL = 'http://localhost/rpc/testnet';
const ACCOUNT = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM';
const server = createServer({
  rpcUrls: { devnet: RPC_URL, testnet: TESTNET_RPC_URL },
});

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => resetBalances());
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
