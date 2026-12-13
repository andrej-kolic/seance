/**
 * The fake RPC's methods that price, check, send and confirm a transaction on
 * the fake chain in `./fake-ledger.ts`.
 */

import {
  getBase58Decoder,
  getBase64Encoder,
  SOLANA_ERROR__JSON_RPC__SERVER_ERROR_SEND_TRANSACTION_PREFLIGHT_FAILURE,
  SOLANA_ERROR__JSON_RPC__SERVER_ERROR_TRANSACTION_SIGNATURE_VERIFICATION_FAILURE,
} from '@solana/kit';
import * as z from 'zod';
import {
  applyTransaction,
  CONTEXT,
  feeOf,
  isSent,
  rentExemptMinimum,
  simulateTransaction,
  type TransactionError,
} from './fake-ledger';
import { jsonRpcError, rpcMethod, type RpcMethods } from './json-rpc';

let blockhashCount = 0;

// Returns a new blockhash on every call, as a real network does every few
// hundred milliseconds. That way two identical transfers get different
// signatures, and both go through. The fake doesn't check blockhashes.
function nextBlockhash(): string {
  const bytes = new Uint8Array(32);
  new DataView(bytes.buffer).setUint32(28, ++blockhashCount);
  return getBase58Decoder().decode(bytes);
}

// The params of the methods that take a base64 message or transaction first.
const base64ParamsSchema = z.tuple([z.base64()]).rest(z.unknown());

// The reply a real RPC gives when it refuses a send before running it.
function preflightError(err: TransactionError) {
  return jsonRpcError(
    SOLANA_ERROR__JSON_RPC__SERVER_ERROR_SEND_TRANSACTION_PREFLIGHT_FAILURE,
    'Transaction simulation failed',
    { err, logs: [], accounts: null, unitsConsumed: 0, returnData: null },
  );
}

/** The fake RPC's methods that price, check, send and confirm a send. */
export const TRANSACTION_METHODS = {
  getLatestBlockhash: rpcMethod(z.unknown(), () => ({
    context: CONTEXT,
    value: { blockhash: nextBlockhash(), lastValidBlockHeight: 1000 },
  })),

  getFeeForMessage: rpcMethod(base64ParamsSchema, (_network, [message]) => ({
    context: CONTEXT,
    value: Number(feeOf(new Uint8Array(getBase64Encoder().encode(message)))),
  })),

  // Params: the account's size in bytes, then an optional config.
  getMinimumBalanceForRentExemption: rpcMethod(
    z.tuple([z.int().min(0)]).rest(z.unknown()),
    (_network, [size]) => Number(rentExemptMinimum(BigInt(size))),
  ),

  simulateTransaction: rpcMethod(
    base64ParamsSchema,
    (network, [transaction]) => ({
      context: CONTEXT,
      value: {
        err: simulateTransaction(network, transaction),
        logs: [],
        accounts: null,
        unitsConsumed: 150,
        returnData: null,
      },
    }),
  ),

  sendTransaction: rpcMethod(
    base64ParamsSchema,
    async (network, [transaction]) => {
      const sent = await applyTransaction(network, transaction);
      if (!('error' in sent)) return sent.signature;
      return sent.error === 'signature'
        ? jsonRpcError(
            SOLANA_ERROR__JSON_RPC__SERVER_ERROR_TRANSACTION_SIGNATURE_VERIFICATION_FAILURE,
            'Transaction signature verification failure',
          )
        : preflightError(sent.error);
    },
  ),

  getEpochInfo: rpcMethod(z.unknown(), () => ({
    absoluteSlot: 1,
    blockHeight: 1,
    epoch: 0,
    slotIndex: 1,
    slotsInEpoch: 432_000,
    transactionCount: null,
  })),

  getSignatureStatuses: rpcMethod(
    z.tuple([z.array(z.string())]).rest(z.unknown()),
    (network, [signatures]) => ({
      context: CONTEXT,
      value: signatures.map((signature) =>
        isSent(network, signature)
          ? {
              slot: 1,
              confirmations: null,
              err: null,
              confirmationStatus: 'confirmed',
            }
          : null,
      ),
    }),
  ),
} satisfies RpcMethods;
