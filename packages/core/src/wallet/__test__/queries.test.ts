import { configureLogging, type LogRecord } from '@repo/commons';
import {
  address,
  createTransactionMessage,
  generateKeyPairSigner,
  lamports,
  setTransactionMessageFeePayerSigner,
  signature,
  successfulSingleTransactionPlanResult,
  type Signature,
} from '@solana/kit';
import {
  MutationObserver,
  QueryClient,
  QueryObserver,
  type QueryExecuteOptions,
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
import { resetBalances, resetTokens, resetTransactions } from '../fake-ledger';
import { failRpcMethod } from '../mocks';
import { walletMutations, type SendClient } from '../mutations';
import { walletKeys, walletQueries } from '../queries';
import { createServer } from '../../mocks/msw-node';

const RPC_URL = 'http://localhost/rpc/devnet';
const RECIPIENT = address('9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM');
const SIGNATURE = signature('1'.repeat(64));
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

/** Keeps a query active, as a page showing its data does. */
async function watch<T>(options: QueryExecuteOptions<T>) {
  const observer = new QueryObserver(client, options);
  onTestFinished(observer.subscribe(() => {}));
  await client.query(options);
  return observer;
}

/**
 * A Kit client whose wallet signs with a new key, and whose sends the network
 * confirms (`send` resolves) or refuses (`send` rejects) without a request.
 */
async function sendClient(
  send: () => Promise<Signature> = () => Promise.resolve(SIGNATURE),
): Promise<SendClient> {
  const payer = await generateKeyPairSigner();
  const message = setTransactionMessageFeePayerSigner(
    payer,
    createTransactionMessage({ version: 0 }),
  );
  return {
    network: 'devnet',
    rpcUrl: RPC_URL,
    payer,
    sendTransaction: async () =>
      successfulSingleTransactionPlanResult(message, {
        signature: await send(),
      }),
  };
}

describe('walletQueries', () => {
  it('loads the balance and caches it under walletKeys.balance', async () => {
    const balance = await client.query(
      walletQueries.balance('devnet', RPC_URL, RECIPIENT),
    );

    expect(balance).toBe(1_500_000_000n);
    expect(client.getQueryData(walletKeys.balance('devnet', RECIPIENT))).toBe(
      balance,
    );
  });

  it('shows a failed load at once instead of retrying it', async () => {
    server.use(failRpcMethod(RPC_URL, 'getBalance', { once: true }));
    const observer = new QueryObserver(
      client,
      walletQueries.balance('devnet', RPC_URL, RECIPIENT),
    );
    onTestFinished(observer.subscribe(() => {}));

    await vi.waitFor(() =>
      expect(observer.getCurrentResult().status).toBe('error'),
    );
  });

  it('keeps the same transactions when a reload finds no change', async () => {
    const options = walletQueries.recentTransactions(
      'devnet',
      RPC_URL,
      RECIPIENT,
    );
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
      walletQueries.typedAddressBalance('devnet', RPC_URL, null),
    );
    onTestFinished(observer.subscribe(() => {}));

    expect(observer.getCurrentResult()).toMatchObject({
      status: 'pending',
      fetchStatus: 'idle',
    });
  });
});

describe('walletMutations.sendSol', () => {
  it('resolves with the signature and reloads both balances and the transactions', async () => {
    const wallet = await sendClient();
    const owner = wallet.payer.address;
    const ownBalance = await watch(
      walletQueries.balance('devnet', RPC_URL, owner),
    );
    const recipientBalance = await watch(
      walletQueries.balance('devnet', RPC_URL, RECIPIENT),
    );
    const transactions = await watch(
      walletQueries.recentTransactions('devnet', RPC_URL, owner),
    );
    resetBalances({ [owner]: lamports(1n), [RECIPIENT]: lamports(2n) });
    resetTransactions({ [owner]: [] });

    const sent = await new MutationObserver(
      client,
      walletMutations.sendSol(wallet, owner),
    ).mutate({ destination: RECIPIENT, amount: lamports(1n) });

    expect(sent).toBe(SIGNATURE);
    expect(ownBalance.getCurrentResult().data).toBe(1n);
    expect(recipientBalance.getCurrentResult().data).toBe(2n);
    expect(transactions.getCurrentResult().data).toEqual([]);
  });

  it('reloads the balance after a failed send too, since it may have landed', async () => {
    const wallet = await sendClient(() =>
      Promise.reject(new Error('confirmation timed out')),
    );
    const owner = wallet.payer.address;
    const ownBalance = await watch(
      walletQueries.balance('devnet', RPC_URL, owner),
    );
    resetBalances({ [owner]: lamports(1n) });

    await expect(
      new MutationObserver(
        client,
        walletMutations.sendSol(wallet, owner),
      ).mutate({
        destination: RECIPIENT,
        amount: lamports(1n),
      }),
    ).rejects.toThrow('confirmation timed out');
    expect(ownBalance.getCurrentResult().data).toBe(1n);
  });
});

describe('walletMutations.sendToken', () => {
  it('reloads the tokens and marks every recipient check on the network stale', async () => {
    const wallet = await sendClient();
    const owner = wallet.payer.address;
    const tokens = await watch(walletQueries.tokens('devnet', RPC_URL, owner));
    const holding = tokens.getCurrentResult().data?.[0];
    if (!holding) throw new Error('the sample tokens are missing');
    const recipientCheck = walletQueries.tokenRecipient(
      'devnet',
      RPC_URL,
      RECIPIENT,
      holding.mint,
    );
    await client.query(recipientCheck);
    resetTokens({ [owner]: [] });

    await new MutationObserver(
      client,
      walletMutations.sendToken(wallet, owner, holding),
    ).mutate({ recipient: RECIPIENT, amount: 1n });

    expect(tokens.getCurrentResult().data).toEqual([]);
    expect(client.getQueryState(recipientCheck.queryKey)?.isInvalidated).toBe(
      true,
    );
  });

  it('reloads the tokens after a failed send too, since it may have landed', async () => {
    const wallet = await sendClient(() =>
      Promise.reject(new Error('confirmation timed out')),
    );
    const owner = wallet.payer.address;
    const tokens = await watch(walletQueries.tokens('devnet', RPC_URL, owner));
    const holding = tokens.getCurrentResult().data?.[0];
    if (!holding) throw new Error('the sample tokens are missing');
    resetTokens({ [owner]: [] });

    await expect(
      new MutationObserver(
        client,
        walletMutations.sendToken(wallet, owner, holding),
      ).mutate({ recipient: RECIPIENT, amount: 1n }),
    ).rejects.toThrow('confirmation timed out');
    expect(tokens.getCurrentResult().data).toEqual([]);
  });
});

describe('walletMutations logging', () => {
  let records: LogRecord[];
  beforeEach(() => {
    records = [];
    configureLogging({
      level: 'silent',
      levels: { 'core:wallet:mutations': 'debug' },
      appenders: [(record) => records.push(record)],
    });
  });
  // Back to vitest.setup.ts's level, even when a test fails before resetting.
  afterEach(() => configureLogging({ level: 'silent' }));

  const lines = () =>
    records.map(({ level, name, args }) => [level, name, ...args]);

  it('logs the start and end of a send as debug, without address or signature', async () => {
    const wallet = await sendClient();

    await new MutationObserver(
      client,
      walletMutations.sendSol(wallet, wallet.payer.address),
    ).mutate({ destination: RECIPIENT, amount: lamports(1n) });

    expect(lines()).toEqual([
      ['debug', 'core:wallet:mutations', 'sending SOL'],
      ['debug', 'core:wallet:mutations', 'sent SOL'],
    ]);
  });

  it('logs a failed SOL send as an error, with the innermost cause', async () => {
    const wallet = await sendClient(() =>
      Promise.reject(new Error('confirmation timed out')),
    );

    await new MutationObserver(
      client,
      walletMutations.sendSol(wallet, wallet.payer.address),
    )
      .mutate({ destination: RECIPIENT, amount: lamports(1n) })
      .catch(() => {});

    expect(lines()).toEqual([
      ['debug', 'core:wallet:mutations', 'sending SOL'],
      [
        'error',
        'core:wallet:mutations',
        'SOL send failed',
        'Error: confirmation timed out',
      ],
    ]);
  });

  it('logs a failed token send as an error, with the innermost cause', async () => {
    const wallet = await sendClient(() =>
      Promise.reject(
        new Error('Send failed', {
          cause: new Error('User rejected the request.'),
        }),
      ),
    );
    const tokens = await client.query(
      walletQueries.tokens('devnet', RPC_URL, wallet.payer.address),
    );
    const holding = tokens[0];
    if (!holding) throw new Error('the sample tokens are missing');

    await new MutationObserver(
      client,
      walletMutations.sendToken(wallet, wallet.payer.address, holding),
    )
      .mutate({ recipient: RECIPIENT, amount: 1n })
      .catch(() => {});

    expect(lines()).toEqual([
      ['debug', 'core:wallet:mutations', 'sending token'],
      [
        'error',
        'core:wallet:mutations',
        'token send failed',
        'Error: User rejected the request.',
      ],
    ]);
  });
});
