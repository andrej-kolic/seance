import { address, lamports, SolanaError } from '@solana/kit';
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
import { getTokenHoldings } from '../../account/api';
import { USDC_MINT, usdcHolding } from '../../__test__/usdc';
import { createServer } from '../../mocks/msw-node';
import {
  getRentExemptMinimum,
  getSolTransferFee,
  getTokenAccountRent,
  getTokenRecipient,
  getTokenTransferFee,
} from '../api';
import {
  resetBalances,
  resetTokens,
  resetTransactions,
  failRpcMethod,
  tokenAccountAddress,
} from '../../mocks/handlers';

const RPC_URL = 'http://localhost/rpc/devnet';
const ACCOUNT = address('9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM');
const RECIPIENT = address('GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp');
const server = createServer({ rpcUrls: { devnet: RPC_URL } });

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  resetBalances();
  resetTransactions();
  resetTokens();
});
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// Answers getAccountInfo, on devnet, with an account of `owner` that stores
// `space` bytes, and leaves every other method to the mocked RPC.
function replyToGetAccountInfo({
  owner,
  space,
}: {
  owner: string;
  space: number;
}) {
  return http.post(RPC_URL, async ({ request }) => {
    const body = (await request.clone().json()) as {
      id: unknown;
      method: unknown;
    };
    if (body.method !== 'getAccountInfo') return undefined;
    return HttpResponse.json({
      jsonrpc: '2.0',
      id: body.id,
      result: {
        context: { slot: 1 },
        value: {
          data: ['', 'base64'],
          executable: false,
          lamports: 1_000_000_000,
          owner,
          rentEpoch: 0,
          space,
        },
      },
    });
  });
}

describe('getSolTransferFee', () => {
  it('returns the fee for one signature, 5000 lamports', async () => {
    expect(
      await getSolTransferFee(RPC_URL, ACCOUNT, RECIPIENT, lamports(1_000n)),
    ).toBe(5000n);
  });

  it('throws when the RPC replies with an HTTP error', async () => {
    server.use(failRpcMethod(RPC_URL, 'getFeeForMessage'));

    await expect(
      getSolTransferFee(RPC_URL, ACCOUNT, RECIPIENT, lamports(1_000n)),
    ).rejects.toThrow(SolanaError);
  });
});

describe('getRentExemptMinimum', () => {
  it('returns the minimum the mock enforces', async () => {
    expect(await getRentExemptMinimum(RPC_URL)).toBe(890_880n);
  });
});

describe('getTokenAccountRent', () => {
  it('returns what the mock charges for a token account', async () => {
    expect(await getTokenAccountRent(RPC_URL)).toBe(2_039_280n);
  });
});

describe('getTokenTransferFee', () => {
  it('returns the fee for one signature, 5000 lamports', async () => {
    expect(
      await getTokenTransferFee(RPC_URL, ACCOUNT, await usdcHolding(ACCOUNT), {
        recipient: address(RECIPIENT),
        amount: 1n,
      }),
    ).toBe(5000n);
  });
});

describe('getTokenRecipient', () => {
  it('finds the token account of a wallet that holds the mint', async () => {
    expect(await getTokenRecipient(RPC_URL, RECIPIENT, USDC_MINT)).toEqual({
      isWallet: true,
      tokenAccount: await tokenAccountAddress(RECIPIENT, USDC_MINT),
      hasTokenAccount: true,
      isUnused: false,
    });
  });

  it('finds no token account for a wallet without the mint', async () => {
    resetTokens({ [RECIPIENT]: [] });

    expect(await getTokenRecipient(RPC_URL, RECIPIENT, USDC_MINT)).toEqual({
      isWallet: true,
      tokenAccount: await tokenAccountAddress(RECIPIENT, USDC_MINT),
      hasTokenAccount: false,
      isUnused: false,
    });
  });

  it('marks an address with no SOL and no transactions as unused', async () => {
    resetBalances({ [RECIPIENT]: 0n });
    resetTransactions({ [RECIPIENT]: [] });

    expect(
      await getTokenRecipient(RPC_URL, RECIPIENT, USDC_MINT),
    ).toMatchObject({ isUnused: true });
  });

  it('does not mark an address with no SOL but past transactions as unused', async () => {
    resetBalances({ [RECIPIENT]: 0n });

    expect(
      await getTokenRecipient(RPC_URL, RECIPIENT, USDC_MINT),
    ).toMatchObject({ isUnused: false });
  });

  it('tells a token account from a wallet', async () => {
    // The mocked RPC knows a token account only once it has listed the
    // owner's tokens.
    await getTokenHoldings(RPC_URL, 'devnet', ACCOUNT);
    const tokenAccount = address(await tokenAccountAddress(ACCOUNT, USDC_MINT));

    expect(
      await getTokenRecipient(RPC_URL, tokenAccount, USDC_MINT),
    ).toMatchObject({ isWallet: false });
  });

  it('marks an account that another program owns as not a wallet', async () => {
    server.use(
      replyToGetAccountInfo({
        owner: 'Stake11111111111111111111111111111111111111',
        space: 200,
      }),
    );

    expect(
      await getTokenRecipient(RPC_URL, RECIPIENT, USDC_MINT),
    ).toMatchObject({ isWallet: false });
  });

  it('marks a System program account that stores data as not a wallet', async () => {
    // A nonce account stores 80 bytes.
    server.use(
      replyToGetAccountInfo({
        owner: '11111111111111111111111111111111',
        space: 80,
      }),
    );

    expect(
      await getTokenRecipient(RPC_URL, RECIPIENT, USDC_MINT),
    ).toMatchObject({ isWallet: false });
  });

  it('throws when the RPC replies with an HTTP error', async () => {
    server.use(failRpcMethod(RPC_URL, 'getAccountInfo'));

    await expect(
      getTokenRecipient(RPC_URL, RECIPIENT, USDC_MINT),
    ).rejects.toThrow(SolanaError);
  });
});

describe('logging', () => {
  let records: LogRecord[];
  beforeEach(() => {
    records = [];
    configureLogging({
      level: 'silent',
      levels: { 'core:transfer:api': 'debug' },
      appenders: [(record) => records.push(record)],
    });
  });
  // Back to vitest.setup.ts's level, even when a test fails before resetting.
  afterEach(() => configureLogging({ level: 'silent' }));

  it('tells the two rent checks apart when they fail', async () => {
    server.use(failRpcMethod(RPC_URL, 'getMinimumBalanceForRentExemption'));

    await getRentExemptMinimum(RPC_URL).catch(() => {});
    await getTokenAccountRent(RPC_URL).catch(() => {});

    expect(
      records
        .filter(({ level }) => level === 'error')
        .map(({ args }) => args[0]),
    ).toEqual([
      'getMinimumBalanceForRentExemption (wallet) failed',
      'getMinimumBalanceForRentExemption (token account) failed',
    ]);
  });
});
