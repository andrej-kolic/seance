/**
 * Fake Solana RPC for the in-app mock, unit tests and E2E tests, one per
 * network: the HTTP methods here, the WebSocket that confirms a send in
 * `./mock-subscriptions.ts`. Both answer from the fake chain in
 * `./fake-ledger.ts`.
 */

import {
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
import {
  applyTransaction,
  balanceOf,
  CONTEXT,
  feeOf,
  isSent,
  RENT_EXEMPT_MINIMUM,
  simulateTransaction,
  transactionsOf,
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
      case 'getMinimumBalanceForRentExemption':
        return rpcResult(id, Number(RENT_EXEMPT_MINIMUM));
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
