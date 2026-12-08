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
  lamports,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
  SOLANA_ERROR__JSON_RPC__INVALID_REQUEST,
  SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR,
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
import { configureLogging, type LogRecord } from '@repo/commons';
import { getTransferSolInstruction } from '@solana-program/system';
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
import { resetBalances, resetTokens, resetTransactions } from '../fake-ledger';
import { failRpcMethod, tokenAccountAddress } from '../mocks';
import {
  tokenTransferInstructionPlan,
  type TokenHolding,
} from '../token-transfer';
import { createServer } from '../../mocks/msw-node';
import {
  getBalance,
  getRecentTransactions,
  getRentExemptMinimum,
  getTokenAccountRent,
  getTokenHoldings,
  getTokenRecipient,
  getTokenTransferFee,
  getSolTransferFee,
} from '../api';

const RPC_URL = 'http://localhost/rpc/devnet';
const TESTNET_RPC_URL = 'http://localhost/rpc/testnet';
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
    expect(listed.map(({ failed }) => failed)).toEqual([false, true, false]);
  });

  it('returns the time, signature and failure the mock was given', async () => {
    resetTransactions({
      [ACCOUNT]: [
        { signature: SIGNATURE, blockTime: 1_764_756_000 },
        { signature: SIGNATURE, blockTime: null, failed: true },
      ],
    });

    const listed = await getRecentTransactions(RPC_URL, ACCOUNT);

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
    expect(listed[0]?.time).toBe(Date.parse('2025-12-03T10:00:00Z'));
  });

  it('throws when the RPC replies with an HTTP error', async () => {
    server.use(failRpcMethod(RPC_URL, 'getSignaturesForAddress'));

    await expect(getRecentTransactions(RPC_URL, ACCOUNT)).rejects.toThrow(
      SolanaError,
    );
  });
});

const USDC_MINT = address('4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU');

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
const OTHER_MINT = address('So11111111111111111111111111111111111111112');
const THIRD_MINT = address('Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB');

describe('getTokenHoldings', () => {
  it('returns the two sample tokens for an account the mock has none for', async () => {
    const listed = await getTokenHoldings(RPC_URL, 'devnet', ACCOUNT);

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

    const listed = await getTokenHoldings(RPC_URL, 'devnet', ACCOUNT);

    expect(listed.map(({ mint, amount }) => [mint, amount])).toEqual([
      [USDC_MINT, 1_000_000n],
      [THIRD_MINT, 7n],
      [OTHER_MINT, 0n],
    ]);
  });

  it('returns the tokens the mock was given for the account on that network', async () => {
    resetTokens({}, { testnet: { [ACCOUNT]: [] } });

    expect(await getTokenHoldings(RPC_URL, 'devnet', ACCOUNT)).toHaveLength(2);
    expect(await getTokenHoldings(TESTNET_RPC_URL, 'testnet', ACCOUNT)).toEqual(
      [],
    );
  });

  it('throws when the RPC replies with an HTTP error', async () => {
    server.use(failRpcMethod(RPC_URL, 'getTokenAccountsByOwner'));

    await expect(getTokenHoldings(RPC_URL, 'devnet', ACCOUNT)).rejects.toThrow(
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

const RECIPIENT = address('GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp');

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

    expect(await getBalance(RPC_URL, sender.address)).toBe(
      1_500_000_000n - 1_000_000n - 5000n,
    );
    expect(await getBalance(RPC_URL, RECIPIENT)).toBe(
      1_500_000_000n + 1_000_000n,
    );
    for (const account of [sender.address, RECIPIENT]) {
      const listed = await getRecentTransactions(RPC_URL, account);
      expect(listed[0]).toMatchObject({ signature, failed: false });
    }
  });

  it('changes nothing on another network', async () => {
    const sender = await generateKeyPairSigner();

    await sendTransfer(RPC_URL, sender, 1_000_000n);

    expect(await getBalance(TESTNET_RPC_URL, sender.address)).toBe(
      1_500_000_000n,
    );
  });

  it('forgets the send on reset', async () => {
    const sender = await generateKeyPairSigner();
    await sendTransfer(RPC_URL, sender, 1_000_000n);

    resetBalances();
    resetTransactions();

    expect(await getBalance(RPC_URL, sender.address)).toBe(1_500_000_000n);
    expect(await getRecentTransactions(RPC_URL, sender.address)).toHaveLength(
      3,
    );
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
    expect(await getBalance(RPC_URL, sender.address)).toBe(1_500_000_000n);
  });

  it('refuses a transfer of more than the sender holds, and changes nothing', async () => {
    const sender = await generateKeyPairSigner();
    resetBalances({ [sender.address]: 1_000_000n });

    expect(await refusalCode(sendTransfer(RPC_URL, sender, 1_000_000n))).toBe(
      SOLANA_ERROR__INSTRUCTION_ERROR__CUSTOM,
    );
    expect(await getBalance(RPC_URL, sender.address)).toBe(1_000_000n);
    expect(await getBalance(RPC_URL, RECIPIENT)).toBe(1_500_000_000n);
    expect(await getRecentTransactions(RPC_URL, sender.address)).toHaveLength(
      3,
    );
  });

  it('refuses a send whose fee payer cannot pay the fee', async () => {
    const sender = await generateKeyPairSigner();
    resetBalances({ [sender.address]: 4999n });

    expect(await refusalCode(sendTransfer(RPC_URL, sender, 0n))).toBe(
      SOLANA_ERROR__TRANSACTION_ERROR__INSUFFICIENT_FUNDS_FOR_FEE,
    );
    expect(await getBalance(RPC_URL, sender.address)).toBe(4999n);
  });

  it('refuses the same transaction sent again, and charges it once', async () => {
    const sender = await generateKeyPairSigner();
    const transfer = await buildTransfer(RPC_URL, sender, 1_000_000n);
    await sendWire(RPC_URL, transfer);

    expect(await refusalCode(sendWire(RPC_URL, transfer))).toBe(
      SOLANA_ERROR__TRANSACTION_ERROR__ALREADY_PROCESSED,
    );
    expect(await getBalance(RPC_URL, sender.address)).toBe(
      1_500_000_000n - 1_000_000n - 5000n,
    );
  });

  it('lands the same transfer built twice, as a new blockhash makes it new', async () => {
    const sender = await generateKeyPairSigner();

    await sendTransfer(RPC_URL, sender, 1_000_000n);
    await sendTransfer(RPC_URL, sender, 1_000_000n);

    expect(await getBalance(RPC_URL, sender.address)).toBe(
      1_500_000_000n - 2n * (1_000_000n + 5000n),
    );
  });

  it('refuses a send that leaves the sender some SOL, but less than the minimum', async () => {
    const sender = await generateKeyPairSigner();
    const minimum = await getRentExemptMinimum(RPC_URL);
    resetBalances({ [sender.address]: 10_000_000n });

    expect(
      await refusalCode(
        sendTransfer(RPC_URL, sender, 10_000_000n - 5000n - minimum + 1n),
      ),
    ).toBe(SOLANA_ERROR__TRANSACTION_ERROR__INSUFFICIENT_FUNDS_FOR_RENT);
    expect(await getBalance(RPC_URL, sender.address)).toBe(10_000_000n);
  });

  it('lands a send that leaves the sender exactly empty', async () => {
    const sender = await generateKeyPairSigner();
    resetBalances({ [sender.address]: 10_000_000n });

    await sendTransfer(RPC_URL, sender, 10_000_000n - 5000n);

    expect(await getBalance(RPC_URL, sender.address)).toBe(0n);
  });

  it('refuses a first payment below the minimum to an empty account', async () => {
    const sender = await generateKeyPairSigner();
    const minimum = await getRentExemptMinimum(RPC_URL);
    resetBalances({ [RECIPIENT]: 0n });

    expect(await refusalCode(sendTransfer(RPC_URL, sender, minimum - 1n))).toBe(
      SOLANA_ERROR__TRANSACTION_ERROR__INSUFFICIENT_FUNDS_FOR_RENT,
    );
    await sendTransfer(RPC_URL, sender, minimum);
    expect(await getBalance(RPC_URL, RECIPIENT)).toBe(minimum);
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
    expect(await getBalance(RPC_URL, sender.address)).toBe(1_000_000n);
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

// The sample 12.5 USDC that `owner` holds, as the page passes it on.
async function usdcHolding(owner: string): Promise<TokenHolding> {
  return {
    source: address(await tokenAccountAddress(owner, USDC_MINT)),
    mint: USDC_MINT,
    decimals: 6,
    amount: 12_500_000n,
  };
}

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
  const listed = await getTokenHoldings(RPC_URL, 'devnet', owner);
  return listed.find(({ mint }) => mint === USDC_MINT)?.amount;
}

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

describe('the mocked RPC on a token send', () => {
  it('creates the recipient token account, charges the fee and rent, and moves the tokens', async () => {
    const sender = await generateKeyPairSigner();
    resetTokens({ [RECIPIENT]: [] });

    const signature = await sendUsdc(RPC_URL, sender, 2_500_000n);

    expect(await usdcOf(sender.address)).toBe(10_000_000n);
    expect(await usdcOf(RECIPIENT)).toBe(2_500_000n);
    expect(await getBalance(RPC_URL, sender.address)).toBe(
      1_500_000_000n - 5000n - 2_039_280n,
    );
    expect(await getTokenRecipient(RPC_URL, RECIPIENT, USDC_MINT)).toEqual({
      isWallet: true,
      tokenAccount: await tokenAccountAddress(RECIPIENT, USDC_MINT),
      hasTokenAccount: true,
      isUnused: false,
    });
    for (const account of [sender.address, RECIPIENT]) {
      const listed = await getRecentTransactions(RPC_URL, account);
      expect(listed[0]).toMatchObject({ signature, failed: false });
    }
  });

  it('charges no rent when the recipient has its token account', async () => {
    const sender = await generateKeyPairSigner();

    await sendUsdc(RPC_URL, sender, 2_500_000n);

    expect(await usdcOf(RECIPIENT)).toBe(15_000_000n);
    expect(await getBalance(RPC_URL, sender.address)).toBe(
      1_500_000_000n - 5000n,
    );
  });

  it('refuses a send of more tokens than the sender holds, and changes nothing', async () => {
    const sender = await generateKeyPairSigner();

    expect(await refusalCode(sendUsdc(RPC_URL, sender, 12_500_001n))).toBe(
      SOLANA_ERROR__INSTRUCTION_ERROR__CUSTOM,
    );
    expect(await usdcOf(sender.address)).toBe(12_500_000n);
    expect(await getBalance(RPC_URL, sender.address)).toBe(1_500_000_000n);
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

describe('logging', () => {
  let records: LogRecord[];
  beforeEach(() => {
    records = [];
    configureLogging({
      level: 'silent',
      levels: { 'core:wallet:api': 'debug' },
      appenders: [(record) => records.push(record)],
    });
  });
  // Back to vitest.setup.ts's level, even when a test fails before resetting.
  afterEach(() => configureLogging({ level: 'silent' }));

  const lines = () =>
    records.map(({ level, name, args }) => [level, name, ...args]);

  it('logs the start and end of a balance load as debug, without the address', async () => {
    await getBalance(RPC_URL, ACCOUNT);

    expect(lines()).toEqual([
      ['debug', 'core:wallet:api', 'loading balance'],
      ['debug', 'core:wallet:api', 'loaded balance'],
    ]);
  });

  it('logs how many transactions loaded, without their signatures', async () => {
    await getRecentTransactions(RPC_URL, ACCOUNT);

    expect(lines()).toEqual([
      ['debug', 'core:wallet:api', 'loading recent transactions'],
      ['debug', 'core:wallet:api', 'loaded recent transactions', 3],
    ]);
  });

  it('logs a failed request as an error with the RPC method and only Kit error code', async () => {
    server.use(failRpcMethod(RPC_URL, 'getBalance'));

    await getBalance(RPC_URL, ACCOUNT).catch(() => {});

    expect(lines()).toEqual([
      ['debug', 'core:wallet:api', 'loading balance'],
      [
        'error',
        'core:wallet:api',
        'getBalance failed',
        `SolanaError #${SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR}`,
      ],
    ]);
  });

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
