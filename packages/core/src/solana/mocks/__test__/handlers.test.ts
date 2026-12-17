import {
  address,
  appendTransactionMessageInstruction,
  appendTransactionMessageInstructionPlan,
  compileTransaction,
  createSolanaRpc,
  createTransactionMessage,
  generateKeyPairSigner,
  getBase64EncodedWireTransaction,
  isSolanaError,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
  SOLANA_ERROR__JSON_RPC__INVALID_REQUEST,
  SOLANA_ERROR__INSTRUCTION_ERROR__CUSTOM,
  SOLANA_ERROR__JSON_RPC__METHOD_NOT_FOUND,
  SOLANA_ERROR__JSON_RPC__SERVER_ERROR_SEND_TRANSACTION_PREFLIGHT_FAILURE,
  SOLANA_ERROR__JSON_RPC__SERVER_ERROR_TRANSACTION_SIGNATURE_VERIFICATION_FAILURE,
  SOLANA_ERROR__TRANSACTION_ERROR__ALREADY_PROCESSED,
  SOLANA_ERROR__TRANSACTION_ERROR__INSUFFICIENT_FUNDS_FOR_FEE,
  SOLANA_ERROR__TRANSACTION_ERROR__INSUFFICIENT_FUNDS_FOR_RENT,
  SolanaError,
  type Address,
  type Base64EncodedWireTransaction,
  type KeyPairSigner,
} from '@solana/kit';
import { getTransferSolInstruction } from '@solana-program/system';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';
import {
  firstTransactionCursor,
  getBalance,
  getTokenHoldings,
  getTransactionPage,
} from '../../../account/api';
import { getRentExemptMinimum, getTokenRecipient } from '../../../transfer/api';
import { tokenTransferInstructionPlan } from '../../../transfer/token-transfer';
import { USDC_MINT, usdcHolding } from '../../../__test__/usdc';
import { createServer } from '../../../mocks/msw-node';
import {
  resetBalances,
  resetTokens,
  resetTransactions,
  failRpcMethod,
  tokenAccountAddress,
} from '../../../mocks/handlers';
import { realConnection } from '../../connection';

const RPC_URL = 'http://localhost/rpc/devnet';
const TESTNET_RPC_URL = 'http://localhost/rpc/testnet';
const DEVNET = realConnection('devnet', RPC_URL);
const TESTNET = realConnection('testnet', TESTNET_RPC_URL);
const ACCOUNT = address('9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM');
const server = createServer({
  rpcUrls: { devnet: RPC_URL, testnet: TESTNET_RPC_URL },
});
const RECIPIENT = address('GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp');

// The first page of `account`'s transactions, its token accounts' included,
// as the page lists them.
async function listedTransactions(account: Address) {
  const tokenAccounts = (await getTokenHoldings(DEVNET, account)).map(
    ({ source }) => source,
  );
  const page = await getTransactionPage(
    DEVNET,
    firstTransactionCursor([account, ...tokenAccounts]),
  );
  return page.transactions;
}

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  resetBalances();
  resetTransactions();
  resetTokens();
});
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('failRpcMethod', () => {
  it('fails only its method, and with once only its first request', async () => {
    server.use(
      failRpcMethod(RPC_URL, 'getSignaturesForAddress', { once: true }),
    );

    expect(await getBalance(DEVNET, ACCOUNT)).toBe(1_500_000_000n);
    await expect(listedTransactions(ACCOUNT)).rejects.toThrow(SolanaError);
    expect(await listedTransactions(ACCOUNT)).toHaveLength(3);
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

// Awaits `sending` and returns the Kit error code saying why the mock refused
// it. Kit reports a refused send as a preflight error, the reason as its cause.
async function refusalCode(sending: Promise<unknown>): Promise<number> {
  const error = await sending.then(
    () => undefined,
    (refusal: unknown) => refusal,
  );
  if (
    !isSolanaError(
      error,
      SOLANA_ERROR__JSON_RPC__SERVER_ERROR_SEND_TRANSACTION_PREFLIGHT_FAILURE,
    ) ||
    !isSolanaError(error.cause)
  )
    throw new Error('Expected a refused send', { cause: error });
  return error.cause.context.__code;
}

// Builds a transfer of `amount` lamports from `sender` to `recipient`, with a
// blockhash from the mock at `rpcUrl`, and returns it as a base64 wire
// transaction. With `sign: false`, the sender's signature is left empty.
async function buildTransfer(
  rpcUrl: string,
  sender: KeyPairSigner,
  amount: bigint,
  {
    sign = true,
    recipient = RECIPIENT,
  }: { sign?: boolean; recipient?: Address } = {},
) {
  const { value: latestBlockhash } = await createSolanaRpc(rpcUrl)
    .getLatestBlockhash()
    .send();
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (draft) => setTransactionMessageFeePayerSigner(sender, draft),
    (draft) =>
      setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, draft),
    (draft) =>
      appendTransactionMessageInstruction(
        getTransferSolInstruction({
          source: sender,
          destination: address(recipient),
          amount,
        }),
        draft,
      ),
  );
  const transaction = sign
    ? await signTransactionMessageWithSigners(message)
    : compileTransaction(message);
  return getBase64EncodedWireTransaction(transaction);
}

function sendWire(
  rpcUrl: string,
  wireTransaction: Base64EncodedWireTransaction,
) {
  return createSolanaRpc(rpcUrl)
    .sendTransaction(wireTransaction, { encoding: 'base64' })
    .send();
}

// Builds a transfer of `amount` lamports from `sender` and sends it through
// the mock at `rpcUrl`.
async function sendTransfer(
  rpcUrl: string,
  sender: KeyPairSigner,
  amount: bigint,
  options: { sign?: boolean; recipient?: Address } = {},
) {
  return sendWire(rpcUrl, await buildTransfer(rpcUrl, sender, amount, options));
}

describe('the mocked RPC on a send', () => {
  it('moves the SOL, charges the fee and lists the transaction for both accounts', async () => {
    const sender = await generateKeyPairSigner();

    const signature = await sendTransfer(RPC_URL, sender, 1_000_000n);

    expect(await getBalance(DEVNET, sender.address)).toBe(
      1_500_000_000n - 1_000_000n - 5000n,
    );
    expect(await getBalance(DEVNET, RECIPIENT)).toBe(
      1_500_000_000n + 1_000_000n,
    );
    for (const account of [sender.address, RECIPIENT]) {
      const listed = await listedTransactions(account);
      expect(listed[0]).toMatchObject({ signature, failed: false });
    }
  });

  it('changes nothing on another network', async () => {
    const sender = await generateKeyPairSigner();

    await sendTransfer(RPC_URL, sender, 1_000_000n);

    expect(await getBalance(TESTNET, sender.address)).toBe(1_500_000_000n);
  });

  it('forgets the send on reset', async () => {
    const sender = await generateKeyPairSigner();
    await sendTransfer(RPC_URL, sender, 1_000_000n);

    resetBalances();
    resetTransactions();

    expect(await getBalance(DEVNET, sender.address)).toBe(1_500_000_000n);
    expect(await listedTransactions(sender.address)).toHaveLength(3);
  });

  it('reports the signature confirmed', async () => {
    const sender = await generateKeyPairSigner();
    const signature = await sendTransfer(RPC_URL, sender, 1_000_000n);

    const { value } = await createSolanaRpc(RPC_URL)
      .getSignatureStatuses([signature])
      .send();

    expect(value[0]).toMatchObject({ confirmationStatus: 'confirmed' });
  });

  it('refuses a transaction its fee payer did not sign, and changes nothing', async () => {
    const sender = await generateKeyPairSigner();

    await expect(
      sendTransfer(RPC_URL, sender, 1_000_000n, { sign: false }),
    ).rejects.toMatchObject({
      context: {
        __code:
          SOLANA_ERROR__JSON_RPC__SERVER_ERROR_TRANSACTION_SIGNATURE_VERIFICATION_FAILURE,
      },
    });
    expect(await getBalance(DEVNET, sender.address)).toBe(1_500_000_000n);
  });

  it('refuses a transfer of more than the sender holds, and changes nothing', async () => {
    const sender = await generateKeyPairSigner();
    resetBalances({ [sender.address]: 1_000_000n });

    expect(await refusalCode(sendTransfer(RPC_URL, sender, 1_000_000n))).toBe(
      SOLANA_ERROR__INSTRUCTION_ERROR__CUSTOM,
    );
    expect(await getBalance(DEVNET, sender.address)).toBe(1_000_000n);
    expect(await getBalance(DEVNET, RECIPIENT)).toBe(1_500_000_000n);
    expect(await listedTransactions(sender.address)).toHaveLength(3);
  });

  it('refuses a send whose fee payer cannot pay the fee', async () => {
    const sender = await generateKeyPairSigner();
    resetBalances({ [sender.address]: 4999n });

    expect(await refusalCode(sendTransfer(RPC_URL, sender, 0n))).toBe(
      SOLANA_ERROR__TRANSACTION_ERROR__INSUFFICIENT_FUNDS_FOR_FEE,
    );
    expect(await getBalance(DEVNET, sender.address)).toBe(4999n);
  });

  it('refuses the same transaction sent again, and charges it once', async () => {
    const sender = await generateKeyPairSigner();
    const transfer = await buildTransfer(RPC_URL, sender, 1_000_000n);
    await sendWire(RPC_URL, transfer);

    expect(await refusalCode(sendWire(RPC_URL, transfer))).toBe(
      SOLANA_ERROR__TRANSACTION_ERROR__ALREADY_PROCESSED,
    );
    expect(await getBalance(DEVNET, sender.address)).toBe(
      1_500_000_000n - 1_000_000n - 5000n,
    );
  });

  it('lands the same transfer built twice, as a new blockhash makes it new', async () => {
    const sender = await generateKeyPairSigner();

    await sendTransfer(RPC_URL, sender, 1_000_000n);
    await sendTransfer(RPC_URL, sender, 1_000_000n);

    expect(await getBalance(DEVNET, sender.address)).toBe(
      1_500_000_000n - 2n * (1_000_000n + 5000n),
    );
  });

  it('refuses a send that leaves the sender some SOL, but less than the minimum', async () => {
    const sender = await generateKeyPairSigner();
    const minimum = await getRentExemptMinimum(DEVNET);
    resetBalances({ [sender.address]: 10_000_000n });

    expect(
      await refusalCode(
        sendTransfer(RPC_URL, sender, 10_000_000n - 5000n - minimum + 1n),
      ),
    ).toBe(SOLANA_ERROR__TRANSACTION_ERROR__INSUFFICIENT_FUNDS_FOR_RENT);
    expect(await getBalance(DEVNET, sender.address)).toBe(10_000_000n);
  });

  it('lands a send that leaves the sender exactly empty', async () => {
    const sender = await generateKeyPairSigner();
    resetBalances({ [sender.address]: 10_000_000n });

    await sendTransfer(RPC_URL, sender, 10_000_000n - 5000n);

    expect(await getBalance(DEVNET, sender.address)).toBe(0n);
  });

  it('refuses a first payment below the minimum to an empty account', async () => {
    const sender = await generateKeyPairSigner();
    const minimum = await getRentExemptMinimum(DEVNET);
    resetBalances({ [RECIPIENT]: 0n });

    expect(await refusalCode(sendTransfer(RPC_URL, sender, minimum - 1n))).toBe(
      SOLANA_ERROR__TRANSACTION_ERROR__INSUFFICIENT_FUNDS_FOR_RENT,
    );
    await sendTransfer(RPC_URL, sender, minimum);
    expect(await getBalance(DEVNET, RECIPIENT)).toBe(minimum);
  });

  it('reports in a simulation why a send would be refused, and changes nothing', async () => {
    const sender = await generateKeyPairSigner();
    resetBalances({ [sender.address]: 1_000_000n });
    const transfer = await buildTransfer(RPC_URL, sender, 1_000_000n, {
      sign: false,
    });

    const { value } = await createSolanaRpc(RPC_URL)
      .simulateTransaction(transfer, { encoding: 'base64', sigVerify: false })
      .send();

    expect(value.err).toEqual({ InstructionError: [0n, { Custom: 1n }] });
    expect(await getBalance(DEVNET, sender.address)).toBe(1_000_000n);
  });
});

// Builds a send of `amount` USDC units from `sender` to `recipient`, with a
// blockhash from the mock at `rpcUrl`, signed, as a base64 wire transaction.
async function sendUsdc(
  rpcUrl: string,
  sender: KeyPairSigner,
  amount: bigint,
  recipient = RECIPIENT,
) {
  const plan = await tokenTransferInstructionPlan(
    sender,
    await usdcHolding(sender.address),
    { recipient: address(recipient), amount },
  );
  const { value: latestBlockhash } = await createSolanaRpc(rpcUrl)
    .getLatestBlockhash()
    .send();
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (draft) => setTransactionMessageFeePayerSigner(sender, draft),
    (draft) =>
      setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, draft),
    (draft) => appendTransactionMessageInstructionPlan(plan, draft),
  );
  return sendWire(
    rpcUrl,
    getBase64EncodedWireTransaction(
      await signTransactionMessageWithSigners(message),
    ),
  );
}

// The amount of USDC, in units, that `owner` holds, or undefined for none.
async function usdcOf(owner: Address): Promise<bigint | undefined> {
  const listed = await getTokenHoldings(DEVNET, owner);
  return listed.find(({ mint }) => mint === USDC_MINT)?.amount;
}

describe('the mocked RPC on a token send', () => {
  it('creates the recipient token account, charges the fee and rent, and moves the tokens', async () => {
    const sender = await generateKeyPairSigner();
    resetTokens({ [RECIPIENT]: [] });

    const signature = await sendUsdc(RPC_URL, sender, 2_500_000n);

    expect(await usdcOf(sender.address)).toBe(10_000_000n);
    expect(await usdcOf(RECIPIENT)).toBe(2_500_000n);
    expect(await getBalance(DEVNET, sender.address)).toBe(
      1_500_000_000n - 5000n - 2_039_280n,
    );
    expect(await getTokenRecipient(DEVNET, RECIPIENT, USDC_MINT)).toEqual({
      isWallet: true,
      tokenAccount: await tokenAccountAddress(RECIPIENT, USDC_MINT),
      hasTokenAccount: true,
      isUnused: false,
    });
    for (const account of [sender.address, RECIPIENT]) {
      const listed = await listedTransactions(account);
      expect(listed[0]).toMatchObject({ signature, failed: false });
    }
  });

  it('charges no rent when the recipient has its token account', async () => {
    const sender = await generateKeyPairSigner();

    await sendUsdc(RPC_URL, sender, 2_500_000n);

    expect(await usdcOf(RECIPIENT)).toBe(15_000_000n);
    expect(await getBalance(DEVNET, sender.address)).toBe(
      1_500_000_000n - 5000n,
    );
  });

  it('refuses a send of more tokens than the sender holds, and changes nothing', async () => {
    const sender = await generateKeyPairSigner();

    expect(await refusalCode(sendUsdc(RPC_URL, sender, 12_500_001n))).toBe(
      SOLANA_ERROR__INSTRUCTION_ERROR__CUSTOM,
    );
    expect(await usdcOf(sender.address)).toBe(12_500_000n);
    expect(await getBalance(DEVNET, sender.address)).toBe(1_500_000_000n);
  });

  it('refuses a send whose sender cannot pay the token account rent', async () => {
    const sender = await generateKeyPairSigner();
    resetBalances({ [sender.address]: 2_000_000n });
    resetTokens({ [RECIPIENT]: [] });

    expect(await refusalCode(sendUsdc(RPC_URL, sender, 1n))).toBe(
      SOLANA_ERROR__INSTRUCTION_ERROR__CUSTOM,
    );
    expect(await usdcOf(RECIPIENT)).toBeUndefined();
  });
});
