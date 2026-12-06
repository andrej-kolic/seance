/**
 * Fake Solana RPC for the in-app mock, unit tests and E2E tests, one per
 * network: the HTTP methods here, the WebSocket that confirms a send in
 * `./mock-subscriptions.ts`. Both answer from the fake chain in
 * `./fake-ledger.ts`.
 */

import {
  address,
  getBase58Decoder,
  getBase64Encoder,
  isAddress,
  isJsonRpcPayload,
  SOLANA_ERROR__JSON_RPC__INVALID_PARAMS,
  SOLANA_ERROR__JSON_RPC__INVALID_REQUEST,
  SOLANA_ERROR__JSON_RPC__METHOD_NOT_FOUND,
  SOLANA_ERROR__JSON_RPC__SERVER_ERROR_SEND_TRANSACTION_PREFLIGHT_FAILURE,
  SOLANA_ERROR__JSON_RPC__SERVER_ERROR_TRANSACTION_SIGNATURE_VERIFICATION_FAILURE,
} from '@solana/kit';
import { http, HttpResponse } from 'msw';
import * as z from 'zod';
import { SYSTEM_PROGRAM_ADDRESS } from '@solana-program/system';
import {
  findAssociatedTokenPda,
  TOKEN_PROGRAM_ADDRESS,
} from '@solana-program/token';
import {
  applyTransaction,
  balanceOf,
  CONTEXT,
  feeOf,
  isSent,
  rememberTokenAccount,
  rentExemptMinimum,
  simulateTransaction,
  TOKEN_ACCOUNT_RENT,
  tokenAccountAt,
  tokensOf,
  transactionsOf,
  type FakeToken,
  type TransactionError,
} from './fake-ledger';
import { subscriptionsHandler } from './mock-subscriptions';
import { SOLANA_NETWORKS, type RpcUrls, type SolanaNetwork } from './networks';

let blockhashCount = 0;

// Returns a new blockhash on every call, as a real network does every few
// hundred milliseconds. That way two identical transfers get different
// signatures, and both go through. The fake doesn't check blockhashes.
function nextBlockhash(): string {
  const bytes = new Uint8Array(32);
  new DataView(bytes.buffer).setUint32(28, ++blockhashCount);
  return getBase58Decoder().decode(bytes);
}

/**
 * The RPC methods the fake answers over HTTP. The E2E tests fail on any
 * other, which the fake answers with a JSON-RPC error the page may not show.
 * Its WebSocket at the same address (`ws` for `http`) answers the
 * subscriptions that confirm a send: `signatureSubscribe` and `slotSubscribe`.
 */
export const RPC_METHODS: readonly string[] = [
  'getBalance',
  'getSignaturesForAddress',
  'getLatestBlockhash',
  'getFeeForMessage',
  'simulateTransaction',
  'sendTransaction',
  'getEpochInfo',
  'getSignatureStatuses',
  'getMinimumBalanceForRentExemption',
  'getTokenAccountsByOwner',
  'getAccountInfo',
];

const addressSchema = z.string().refine(isAddress);

// getBalance's params: the address, then an optional config.
const getBalanceParamsSchema = z.tuple([addressSchema]).rest(z.unknown());

// getSignaturesForAddress's params: the address, then an optional config whose
// `limit` the fake applies; it ignores the rest, such as `before`.
const getSignaturesParamsSchema = z.tuple([
  addressSchema,
  z.looseObject({ limit: z.int().min(1).max(1000).optional() }).optional(),
]);

// These are the params of getTokenAccountsByOwner: the owner, then its tokens
// of one program or of one mint. The fake answers only the `jsonParsed`
// encoding, the one that the page asks for:
// ['9WzD…', { programId: 'Tokenkeg…' }, { encoding: 'jsonParsed' }]
// ['9WzD…', { mint: '4zMM…' }, { encoding: 'jsonParsed' }]
const getTokenAccountsParamsSchema = z.tuple([
  addressSchema,
  z.union([
    z.object({ programId: addressSchema }),
    z.object({ mint: addressSchema }),
  ]),
  z.looseObject({ encoding: z.literal('jsonParsed') }),
]);

// These are the params of getAccountInfo. The fake answers only the `base64`
// encoding, with no data, the one that the page asks for:
// ['9WzD…', { encoding: 'base64', dataSlice: { offset: 0, length: 0 } }]
const getAccountInfoParamsSchema = z.tuple([
  addressSchema,
  z.looseObject({
    encoding: z.literal('base64'),
    dataSlice: z.object({ offset: z.literal(0), length: z.literal(0) }),
  }),
]);

// getMinimumBalanceForRentExemption's params: the account's size in bytes,
// then an optional config.
const rentParamsSchema = z.tuple([z.int().min(0)]).rest(z.unknown());

// The params of the methods that take a base64 message or transaction first.
const base64ParamsSchema = z.tuple([z.base64()]).rest(z.unknown());

const getSignatureStatusesParamsSchema = z
  .tuple([z.array(z.string())])
  .rest(z.unknown());

// The request's JSON body, or undefined when it is not JSON, so the JSON-RPC
// check fails and the handler replies with an error.
async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

function rpcError(
  id: string | number | null,
  code: number,
  message: string,
  data?: unknown,
) {
  return HttpResponse.json({
    jsonrpc: '2.0',
    id,
    error: { code, message, data },
  });
}

// The reply a real RPC gives when it refuses a send before running it.
function preflightError(id: string | number | null, err: TransactionError) {
  return rpcError(
    id,
    SOLANA_ERROR__JSON_RPC__SERVER_ERROR_SEND_TRANSACTION_PREFLIGHT_FAILURE,
    'Transaction simulation failed',
    { err, logs: [], accounts: null, unitsConsumed: 0, returnData: null },
  );
}

function rpcResult(id: string | number | null, result: unknown) {
  return HttpResponse.json({ jsonrpc: '2.0', id, result });
}

const TOKEN_ACCOUNT_SIZE = 165;

// Writes `amount` in whole tokens, the way a real RPC writes it. It drops
// trailing zeros: (12_500_000n, 6) gives '12.5', and (7n, 0) gives '7'.
function uiAmountString(amount: bigint, decimals: number): string {
  // Drops the zeros as digits of the number, not with a regular expression
  // such as /0+$/, which runs slowly on a long run of zeros.
  let units = amount;
  let places = decimals;
  while (places > 0 && units % 10n === 0n) {
    units /= 10n;
    places -= 1;
  }
  const digits = units.toString().padStart(places + 1, '0');
  const whole = digits.slice(0, digits.length - places);
  const fraction = digits.slice(digits.length - places);
  return fraction === '' ? whole : `${whole}.${fraction}`;
}

/**
 * Returns the address where a wallet keeps the token `mint` for `owner`, which
 * the fake lists as the token's account. A test that needs a token account's
 * address, such as to paste it as a recipient, gets it here.
 */
export async function tokenAccountAddress(
  owner: string,
  mint: string,
): Promise<string> {
  const [pubkey] = await findAssociatedTokenPda({
    owner: address(owner),
    mint: address(mint),
    tokenProgram: TOKEN_PROGRAM_ADDRESS,
  });
  return pubkey;
}

// Builds the row that a real RPC returns for one token of `owner`, such as
// { pubkey, account: { data: { parsed: { info: { mint, tokenAmount } } } } },
// and remembers its `pubkey` as a token account, for getAccountInfo.
async function tokenAccountRow(owner: string, token: FakeToken) {
  const pubkey = await tokenAccountAddress(owner, token.mint);
  rememberTokenAccount(pubkey, owner, token.mint);
  return {
    pubkey,
    account: {
      data: {
        parsed: {
          info: {
            isNative: false,
            mint: token.mint,
            owner,
            state: 'initialized',
            tokenAmount: {
              amount: token.amount.toString(),
              decimals: token.decimals,
              uiAmount: Number(token.amount) / 10 ** token.decimals,
              uiAmountString: uiAmountString(token.amount, token.decimals),
            },
          },
          type: 'account',
        },
        program: 'spl-token',
        space: TOKEN_ACCOUNT_SIZE,
      },
      executable: false,
      lamports: Number(TOKEN_ACCOUNT_RENT),
      owner: TOKEN_PROGRAM_ADDRESS,
      rentEpoch: 0,
      space: TOKEN_ACCOUNT_SIZE,
    },
  };
}

// Builds getAccountInfo's reply, without the data, for the account at
// `accountAddress`: a token account the fake listed or created, a wallet that
// holds SOL, or null for an account with neither.
function accountInfo(network: SolanaNetwork, accountAddress: string) {
  const base = { data: ['', 'base64'], executable: false, rentEpoch: 0 };
  if (tokenAccountAt(network, accountAddress))
    return {
      ...base,
      lamports: Number(TOKEN_ACCOUNT_RENT),
      owner: TOKEN_PROGRAM_ADDRESS,
      space: TOKEN_ACCOUNT_SIZE,
    };
  const lamports = balanceOf(network, accountAddress);
  return lamports === 0n
    ? null
    : {
        ...base,
        lamports: Number(lamports),
        owner: SYSTEM_PROGRAM_ADDRESS,
        space: 0,
      };
}

/**
 * Creates a fake Solana RPC at each network's address in `rpcUrls`: one POST
 * address for every method, as JSON-RPC has. Unknown methods get JSON-RPC's
 * "Method not found" error, so the call that sent one throws.
 */
export function walletHandlers(rpcUrls: RpcUrls) {
  return SOLANA_NETWORKS.flatMap((network) => {
    const rpcUrl = rpcUrls[network];
    return rpcUrl === undefined
      ? []
      : [rpcHandler(network, rpcUrl), subscriptionsHandler(network, rpcUrl)];
  });
}

function rpcHandler(network: SolanaNetwork, rpcUrl: string) {
  return http.post(rpcUrl, async ({ request }) => {
    const body = await readJson(request);
    if (!isJsonRpcPayload(body))
      return rpcError(
        null,
        SOLANA_ERROR__JSON_RPC__INVALID_REQUEST,
        'Invalid request',
      );
    const { method, params } = body;
    // Kit's check leaves out `id`, which the reply echoes back.
    const id =
      'id' in body &&
      (typeof body.id === 'string' || typeof body.id === 'number')
        ? body.id
        : null;

    switch (method) {
      case 'getBalance': {
        const parsed = getBalanceParamsSchema.safeParse(params);
        if (!parsed.success)
          return rpcError(
            id,
            SOLANA_ERROR__JSON_RPC__INVALID_PARAMS,
            'Invalid params',
          );
        const lamports = balanceOf(network, parsed.data[0]);
        return HttpResponse.json({
          jsonrpc: '2.0',
          id,
          result: { context: CONTEXT, value: Number(lamports) },
        });
      }
      case 'getSignaturesForAddress': {
        const parsed = getSignaturesParamsSchema.safeParse(params);
        if (!parsed.success)
          return rpcError(
            id,
            SOLANA_ERROR__JSON_RPC__INVALID_PARAMS,
            'Invalid params',
          );
        const [account, config] = parsed.data;
        const listed = transactionsOf(network, account).slice(
          0,
          config?.limit ?? 1000,
        );
        return HttpResponse.json({
          jsonrpc: '2.0',
          id,
          result: listed.map(({ signature, blockTime, failed }) => ({
            signature,
            slot: 1,
            // The error a failed program instruction gives.
            err: failed ? { InstructionError: [0, { Custom: 1 }] } : null,
            memo: null,
            blockTime,
            confirmationStatus: 'finalized',
          })),
        });
      }
      case 'getLatestBlockhash':
        return rpcResult(id, {
          context: CONTEXT,
          value: { blockhash: nextBlockhash(), lastValidBlockHeight: 1000 },
        });
      case 'getFeeForMessage': {
        const parsed = base64ParamsSchema.safeParse(params);
        if (!parsed.success)
          return rpcError(
            id,
            SOLANA_ERROR__JSON_RPC__INVALID_PARAMS,
            'Invalid params',
          );
        const fee = feeOf(
          new Uint8Array(getBase64Encoder().encode(parsed.data[0])),
        );
        return rpcResult(id, { context: CONTEXT, value: Number(fee) });
      }
      case 'simulateTransaction': {
        const parsed = base64ParamsSchema.safeParse(params);
        if (!parsed.success)
          return rpcError(
            id,
            SOLANA_ERROR__JSON_RPC__INVALID_PARAMS,
            'Invalid params',
          );
        return rpcResult(id, {
          context: CONTEXT,
          value: {
            err: simulateTransaction(network, parsed.data[0]),
            logs: [],
            accounts: null,
            unitsConsumed: 150,
            returnData: null,
          },
        });
      }
      case 'getTokenAccountsByOwner': {
        const parsed = getTokenAccountsParamsSchema.safeParse(params);
        if (!parsed.success)
          return rpcError(
            id,
            SOLANA_ERROR__JSON_RPC__INVALID_PARAMS,
            'Invalid params',
          );
        const [owner, filter] = parsed.data;
        // Every token in the fake chain is a Token program token, so a
        // request for another program's tokens, such as Token-2022, gets [].
        const held = tokensOf(network, owner).filter((token) =>
          'mint' in filter
            ? token.mint === filter.mint
            : filter.programId === TOKEN_PROGRAM_ADDRESS,
        );
        return rpcResult(id, {
          context: CONTEXT,
          value: await Promise.all(
            held.map((token) => tokenAccountRow(owner, token)),
          ),
        });
      }
      case 'getAccountInfo': {
        const parsed = getAccountInfoParamsSchema.safeParse(params);
        if (!parsed.success)
          return rpcError(
            id,
            SOLANA_ERROR__JSON_RPC__INVALID_PARAMS,
            'Invalid params',
          );
        return rpcResult(id, {
          context: CONTEXT,
          value: accountInfo(network, parsed.data[0]),
        });
      }
      case 'getMinimumBalanceForRentExemption': {
        const parsed = rentParamsSchema.safeParse(params);
        if (!parsed.success)
          return rpcError(
            id,
            SOLANA_ERROR__JSON_RPC__INVALID_PARAMS,
            'Invalid params',
          );
        return rpcResult(id, Number(rentExemptMinimum(BigInt(parsed.data[0]))));
      }
      case 'sendTransaction': {
        const parsed = base64ParamsSchema.safeParse(params);
        if (!parsed.success)
          return rpcError(
            id,
            SOLANA_ERROR__JSON_RPC__INVALID_PARAMS,
            'Invalid params',
          );
        const sent = await applyTransaction(network, parsed.data[0]);
        if (!('error' in sent)) return rpcResult(id, sent.signature);
        return sent.error === 'signature'
          ? rpcError(
              id,
              SOLANA_ERROR__JSON_RPC__SERVER_ERROR_TRANSACTION_SIGNATURE_VERIFICATION_FAILURE,
              'Transaction signature verification failure',
            )
          : preflightError(id, sent.error);
      }
      case 'getEpochInfo':
        return rpcResult(id, {
          absoluteSlot: 1,
          blockHeight: 1,
          epoch: 0,
          slotIndex: 1,
          slotsInEpoch: 432_000,
          transactionCount: null,
        });
      case 'getSignatureStatuses': {
        const parsed = getSignatureStatusesParamsSchema.safeParse(params);
        if (!parsed.success)
          return rpcError(
            id,
            SOLANA_ERROR__JSON_RPC__INVALID_PARAMS,
            'Invalid params',
          );
        return rpcResult(id, {
          context: CONTEXT,
          value: parsed.data[0].map((signature) =>
            isSent(network, signature)
              ? {
                  slot: 1,
                  confirmations: null,
                  err: null,
                  confirmationStatus: 'confirmed',
                }
              : null,
          ),
        });
      }
      default:
        return rpcError(
          id,
          SOLANA_ERROR__JSON_RPC__METHOD_NOT_FOUND,
          'Method not found',
        );
    }
  });
}

/**
 * A handler that answers `method` at `rpcUrl` with HTTP 500 and passes every
 * other method on to the fake RPC; with `once`, only the first such request.
 * Add it with `server.use` or `network.use`, so it runs before the fake.
 */
export function failRpcMethod(
  rpcUrl: string,
  method: string,
  { once = false }: { once?: boolean } = {},
) {
  let failed = false;
  // Not MSW's own `once`: it is used up by the first request of any method.
  return http.post(rpcUrl, async ({ request }) => {
    const body = await readJson(request.clone());
    if (!isJsonRpcPayload(body) || body.method !== method) return undefined;
    // Checked after the await, so of two overlapping requests only one fails.
    if (once && failed) return undefined;
    failed = true;
    return new HttpResponse(null, { status: 500 });
  });
}
