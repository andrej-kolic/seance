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
  InfiniteQueryObserver,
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
} from 'vitest';
import { accountQueries } from '../../account/queries';
import { createServer } from '../../mocks/msw-node';
import { transferMutations, type SendClient } from '../mutations';
import { transferQueries } from '../queries';
import {
  resetBalances,
  resetTokens,
  resetTransactions,
} from '../../mocks/handlers';
import { realConnection } from '../../solana/connection';

const RPC_URL = 'http://localhost/rpc/devnet';
const DEVNET = realConnection('devnet', RPC_URL);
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
    connection: DEVNET,
    payer,
    sendTransaction: async () =>
      successfulSingleTransactionPlanResult(message, {
        signature: await send(),
      }),
  };
}

describe('transferMutations.sendSol', () => {
  it('resolves with the signature and reloads the balance, the transactions and the recipient check', async () => {
    const wallet = await sendClient();
    const owner = wallet.payer.address;
    const ownBalance = await watch(accountQueries.balance(DEVNET, owner));
    const recipientCheck = await watch(
      transferQueries.solRecipient(DEVNET, RECIPIENT),
    );
    const transactions = new InfiniteQueryObserver(
      client,
      accountQueries.transactions(DEVNET, owner),
    );
    onTestFinished(transactions.subscribe(() => {}));
    await client.infiniteQuery(accountQueries.transactions(DEVNET, owner));
    resetBalances({ [owner]: lamports(1n), [RECIPIENT]: lamports(2n) });
    resetTransactions({ [owner]: [] });

    const sent = await new MutationObserver(
      client,
      transferMutations.sendSol(wallet, owner),
    ).mutate({ destination: RECIPIENT, amount: lamports(1n) });

    expect(sent).toBe(SIGNATURE);
    expect(ownBalance.getCurrentResult().data).toBe(1n);
    expect(recipientCheck.getCurrentResult().data?.balance).toBe(2n);
    expect(
      transactions.getCurrentResult().data?.pages[0]?.transactions,
    ).toEqual([]);
  });

  it('reloads the balance after a failed send too, since it may have landed', async () => {
    const wallet = await sendClient(() =>
      Promise.reject(new Error('confirmation timed out')),
    );
    const owner = wallet.payer.address;
    const ownBalance = await watch(accountQueries.balance(DEVNET, owner));
    resetBalances({ [owner]: lamports(1n) });

    await expect(
      new MutationObserver(
        client,
        transferMutations.sendSol(wallet, owner),
      ).mutate({
        destination: RECIPIENT,
        amount: lamports(1n),
      }),
    ).rejects.toThrow('confirmation timed out');
    expect(ownBalance.getCurrentResult().data).toBe(1n);
  });
});

describe('transferMutations.sendToken', () => {
  it('reloads the tokens and marks every recipient check on the network stale', async () => {
    const wallet = await sendClient();
    const owner = wallet.payer.address;
    const tokens = await watch(accountQueries.tokens(DEVNET, owner));
    const holding = tokens.getCurrentResult().data?.[0];
    if (!holding) throw new Error('the sample tokens are missing');
    const recipientCheck = transferQueries.tokenRecipient(
      DEVNET,
      RECIPIENT,
      holding.mint,
    );
    await client.query(recipientCheck);
    resetTokens({ [owner]: [] });

    await new MutationObserver(
      client,
      transferMutations.sendToken(wallet, owner, holding),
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
    const tokens = await watch(accountQueries.tokens(DEVNET, owner));
    const holding = tokens.getCurrentResult().data?.[0];
    if (!holding) throw new Error('the sample tokens are missing');
    resetTokens({ [owner]: [] });

    await expect(
      new MutationObserver(
        client,
        transferMutations.sendToken(wallet, owner, holding),
      ).mutate({ recipient: RECIPIENT, amount: 1n }),
    ).rejects.toThrow('confirmation timed out');
    expect(tokens.getCurrentResult().data).toEqual([]);
  });
});

describe('transferMutations logging', () => {
  let records: LogRecord[];
  beforeEach(() => {
    records = [];
    configureLogging({
      level: 'silent',
      levels: { 'core:transfer:mutations': 'debug' },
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
      transferMutations.sendSol(wallet, wallet.payer.address),
    ).mutate({ destination: RECIPIENT, amount: lamports(1n) });

    expect(lines()).toEqual([
      ['debug', 'core:transfer:mutations', 'sending SOL'],
      ['debug', 'core:transfer:mutations', 'sent SOL'],
    ]);
  });

  it('logs a failed SOL send as an error, with the innermost cause', async () => {
    const wallet = await sendClient(() =>
      Promise.reject(new Error('confirmation timed out')),
    );

    await new MutationObserver(
      client,
      transferMutations.sendSol(wallet, wallet.payer.address),
    )
      .mutate({ destination: RECIPIENT, amount: lamports(1n) })
      .catch(() => {});

    expect(lines()).toEqual([
      ['debug', 'core:transfer:mutations', 'sending SOL'],
      [
        'error',
        'core:transfer:mutations',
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
      accountQueries.tokens(DEVNET, wallet.payer.address),
    );
    const holding = tokens[0];
    if (!holding) throw new Error('the sample tokens are missing');

    await new MutationObserver(
      client,
      transferMutations.sendToken(wallet, wallet.payer.address, holding),
    )
      .mutate({ recipient: RECIPIENT, amount: 1n })
      .catch(() => {});

    expect(lines()).toEqual([
      ['debug', 'core:transfer:mutations', 'sending token'],
      [
        'error',
        'core:transfer:mutations',
        'token send failed',
        'Error: User rejected the request.',
      ],
    ]);
  });
});
