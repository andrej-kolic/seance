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
  getSolRecipient,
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
import { realConnection } from '../../solana/connection';

const RPC_URL = 'http://localhost/rpc/devnet';
const DEVNET = realConnection('devnet', RPC_URL);
const ACCOUNT = address('9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM');
const RECIPIENT = address('GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp');
const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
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
      await getSolTransferFee(DEVNET, ACCOUNT, RECIPIENT, lamports(1_000n)),
    ).toBe(5000n);
  });

  it('throws when the RPC replies with an HTTP error', async () => {
    server.use(failRpcMethod(RPC_URL, 'getFeeForMessage'));

    await expect(
      getSolTransferFee(DEVNET, ACCOUNT, RECIPIENT, lamports(1_000n)),
    ).rejects.toThrow(SolanaError);
  });
});

describe('getRentExemptMinimum', () => {
  it('returns the minimum the mock enforces', async () => {
    expect(await getRentExemptMinimum(DEVNET)).toBe(890_880n);
  });
});

describe('getTokenAccountRent', () => {
  it('returns what the mock charges for a token account', async () => {
    expect(await getTokenAccountRent(DEVNET)).toBe(2_039_280n);
  });
});

describe('getTokenTransferFee', () => {
  it('returns the fee for one signature, 5000 lamports', async () => {
    expect(
      await getTokenTransferFee(DEVNET, ACCOUNT, await usdcHolding(ACCOUNT), {
        recipient: address(RECIPIENT),
        amount: 1n,
      }),
    ).toBe(5000n);
  });
});

describe('getSolRecipient', () => {
  it('returns the balance of a wallet that was used', async () => {
    expect(await getSolRecipient(DEVNET, RECIPIENT)).toEqual({
      balance: 1_500_000_000n,
      isWallet: true,
      isUnused: false,
    });
  });

  it('marks an address with no SOL as unused only without transactions', async () => {
    resetBalances({ [RECIPIENT]: 0n });

    expect(await getSolRecipient(DEVNET, RECIPIENT)).toEqual({
      balance: 0n,
      isWallet: true,
      isUnused: false,
    });

    resetTransactions({ [RECIPIENT]: [] });

    expect(await getSolRecipient(DEVNET, RECIPIENT)).toMatchObject({
      isUnused: true,
    });
  });

  it("marks a token's mint as not a wallet", async () => {
    server.use(replyToGetAccountInfo({ owner: TOKEN_PROGRAM, space: 82 }));

    expect(await getSolRecipient(DEVNET, USDC_MINT)).toMatchObject({
      isWallet: false,
      isUnused: false,
    });
  });

  it('throws when the RPC replies with an HTTP error', async () => {
    resetBalances({ [RECIPIENT]: 0n });
    server.use(failRpcMethod(RPC_URL, 'getSignaturesForAddress'));

    await expect(getSolRecipient(DEVNET, RECIPIENT)).rejects.toThrow(
      SolanaError,
    );
  });
});

describe('getTokenRecipient', () => {
  it('finds the token account of a wallet that holds the mint', async () => {
    expect(await getTokenRecipient(DEVNET, RECIPIENT, USDC_MINT)).toEqual({
      isWallet: true,
      tokenAccount: await tokenAccountAddress(RECIPIENT, USDC_MINT),
      hasTokenAccount: true,
      isUnused: false,
    });
  });

  it('finds no token account for a wallet without the mint', async () => {
    resetTokens({ [RECIPIENT]: [] });

    expect(await getTokenRecipient(DEVNET, RECIPIENT, USDC_MINT)).toEqual({
      isWallet: true,
      tokenAccount: await tokenAccountAddress(RECIPIENT, USDC_MINT),
      hasTokenAccount: false,
      isUnused: false,
    });
  });

  it('marks an address with no SOL and no transactions as unused', async () => {
    resetBalances({ [RECIPIENT]: 0n });
    resetTransactions({ [RECIPIENT]: [] });

    expect(await getTokenRecipient(DEVNET, RECIPIENT, USDC_MINT)).toMatchObject(
      { isUnused: true },
    );
  });

  it('does not mark an address with no SOL but past transactions as unused', async () => {
    resetBalances({ [RECIPIENT]: 0n });

    expect(await getTokenRecipient(DEVNET, RECIPIENT, USDC_MINT)).toMatchObject(
      { isUnused: false },
    );
  });

  it('tells a token account from a wallet', async () => {
    // The mocked RPC knows a token account only once it has listed the
    // owner's tokens.
    await getTokenHoldings(DEVNET, ACCOUNT);
    const tokenAccount = address(await tokenAccountAddress(ACCOUNT, USDC_MINT));

    expect(
      await getTokenRecipient(DEVNET, tokenAccount, USDC_MINT),
    ).toMatchObject({ isWallet: false });
  });

  it('marks an account that another program owns as not a wallet', async () => {
    server.use(
      replyToGetAccountInfo({
        owner: 'Stake11111111111111111111111111111111111111',
        space: 200,
      }),
    );

    expect(await getTokenRecipient(DEVNET, RECIPIENT, USDC_MINT)).toMatchObject(
      { isWallet: false },
    );
  });

  it('marks a System program account that stores data as not a wallet', async () => {
    // A nonce account stores 80 bytes.
    server.use(
      replyToGetAccountInfo({
        owner: '11111111111111111111111111111111',
        space: 80,
      }),
    );

    expect(await getTokenRecipient(DEVNET, RECIPIENT, USDC_MINT)).toMatchObject(
      { isWallet: false },
    );
  });

  it('throws when the RPC replies with an HTTP error', async () => {
    server.use(failRpcMethod(RPC_URL, 'getAccountInfo'));

    await expect(
      getTokenRecipient(DEVNET, RECIPIENT, USDC_MINT),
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

    await getRentExemptMinimum(DEVNET).catch(() => {});
    await getTokenAccountRent(DEVNET).catch(() => {});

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
