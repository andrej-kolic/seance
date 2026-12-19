import {
  address,
  appendTransactionMessageInstruction,
  assertIsTransactionWithBlockhashLifetime,
  createTransactionMessage,
  generateKeyPairSigner,
  isSolanaError,
  pipe,
  sendAndConfirmTransactionFactory,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
  SOLANA_ERROR__JSON_RPC__METHOD_NOT_FOUND,
} from '@solana/kit';
import { getTransferSolInstruction } from '@solana-program/system';
import { TOKEN_PROGRAM_ADDRESS } from '@solana-program/token';
import { beforeEach, describe, expect, it } from 'vitest';
import { mockConnection } from '../connection';
import { resetBalances, resetTransactions } from '../handlers';

const ACCOUNT = address('9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM');
const RECIPIENT = address('GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp');

beforeEach(() => {
  resetBalances();
  resetTransactions();
});

describe('mockConnection', () => {
  it('answers a Solana method in memory, with its integers as BigInts', async () => {
    const { rpc, mocked } = mockConnection('devnet');

    const { value } = await rpc.getBalance(ACCOUNT).send();

    expect(mocked).toBe(true);
    expect(value).toBe(1_500_000_000n);
  });

  it('answers a DAS method through its transport, with its integers as numbers', async () => {
    const { transport } = mockConnection('devnet');

    const reply = await transport<{ result: { total: unknown } }>({
      payload: {
        jsonrpc: '2.0',
        id: 1,
        method: 'getAssetsByOwner',
        params: { ownerAddress: ACCOUNT, page: 1, limit: 12 },
      },
    });

    expect(reply.result.total).toBe(12);
  });

  it('lists 5 transactions under every account and gives it 7 tokens', async () => {
    const { rpc } = mockConnection('devnet');

    const signatures = await rpc.getSignaturesForAddress(ACCOUNT).send();
    const { value: tokens } = await rpc
      .getTokenAccountsByOwner(
        ACCOUNT,
        { programId: TOKEN_PROGRAM_ADDRESS },
        { encoding: 'jsonParsed' },
      )
      .send();

    // The 3 token receipts among the 8 are listed under the token accounts.
    expect(signatures).toHaveLength(5);
    expect(tokens).toHaveLength(7);
  });

  it('rejects a method the fake RPC does not answer with "Method not found"', async () => {
    const { rpc } = mockConnection('devnet');

    const error = await rpc
      .getSupply()
      .send()
      .catch((reason: unknown) => reason);

    expect(isSolanaError(error, SOLANA_ERROR__JSON_RPC__METHOD_NOT_FOUND)).toBe(
      true,
    );
  });

  it('confirms a send through its subscriptions and moves the fake balances', async () => {
    const { rpc, rpcSubscriptions } = mockConnection('devnet');
    const sender = await generateKeyPairSigner();
    const { value: latestBlockhash } = await rpc.getLatestBlockhash().send();
    const transaction = await signTransactionMessageWithSigners(
      pipe(
        createTransactionMessage({ version: 0 }),
        (draft) => setTransactionMessageFeePayerSigner(sender, draft),
        (draft) =>
          setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, draft),
        (draft) =>
          appendTransactionMessageInstruction(
            getTransferSolInstruction({
              source: sender,
              destination: RECIPIENT,
              amount: 1_000_000n,
            }),
            draft,
          ),
      ),
    );

    assertIsTransactionWithBlockhashLifetime(transaction);
    await sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions })(
      transaction,
      { commitment: 'confirmed' },
    );

    const { value } = await rpc.getBalance(sender.address).send();
    expect(value).toBe(1_500_000_000n - 1_000_000n - 5000n);
  });

  it('keeps each network apart, as the fake chain does', async () => {
    const devnet = mockConnection('devnet');
    const testnet = mockConnection('testnet');

    expect(devnet.network).toBe('devnet');
    expect(testnet.network).toBe('testnet');
    const reply = await testnet.transport<{ error?: unknown }>({
      payload: {
        jsonrpc: '2.0',
        id: 1,
        method: 'getAssetsByOwner',
        params: { ownerAddress: ACCOUNT },
      },
    });
    expect(reply.error).toMatchObject({
      code: SOLANA_ERROR__JSON_RPC__METHOD_NOT_FOUND,
    });
  });
});
