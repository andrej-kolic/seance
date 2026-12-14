/**
 * The JSON-RPC parts every fake RPC method shares: how a method reads its
 * params and how it replies with an error. Each method is one `rpcMethod`
 * entry in a table, such as `ACCOUNT_METHODS` in `./account-methods.ts`, and
 * `answerRpcRequest` answers every request from that table, over HTTP
 * (`./handlers.ts`) or in memory (`./rpc-transport.ts`).
 */

import {
  isJsonRpcPayload,
  SOLANA_ERROR__JSON_RPC__INVALID_PARAMS,
  SOLANA_ERROR__JSON_RPC__INVALID_REQUEST,
  SOLANA_ERROR__JSON_RPC__METHOD_NOT_FOUND,
} from '@solana/kit';
import type * as z from 'zod';
import type { SolanaNetwork } from '../networks';

const ERROR = Symbol('JSON-RPC error');

/** A JSON-RPC error that a fake method replies with in place of a result. */
export interface JsonRpcError {
  readonly [ERROR]: {
    readonly code: number;
    readonly message: string;
    readonly data?: unknown;
  };
}

/**
 * The error a method returns to reply with JSON-RPC's `error` instead of a
 * `result`, such as `jsonRpcError(-32601, 'Method not found')`.
 */
export function jsonRpcError(
  code: number,
  message: string,
  data?: unknown,
): JsonRpcError {
  return { [ERROR]: { code, message, data } };
}

// The `error` member of the reply when a method returned `value` from
// `jsonRpcError`, or undefined when `value` is its `result`.
function errorOf(value: unknown): unknown {
  return typeof value === 'object' && value !== null && ERROR in value
    ? value[ERROR]
    : undefined;
}

/**
 * A fake RPC method: it checks the request's params with `params` and replies
 * "Invalid params" when they don't match, else with what `answer` returns for
 * the parsed params on `network`: the `result`, or a `jsonRpcError`.
 * @example
 * rpcMethod(z.tuple([addressSchema]), (network, [account]) =>
 *   balanceOf(network, account),
 * );
 */
export function rpcMethod<Params extends z.ZodType>(
  params: Params,
  answer: (network: SolanaNetwork, params: z.output<Params>) => unknown,
) {
  return (network: SolanaNetwork, raw: unknown): unknown => {
    const parsed = params.safeParse(raw);
    return parsed.success
      ? answer(network, parsed.data)
      : jsonRpcError(SOLANA_ERROR__JSON_RPC__INVALID_PARAMS, 'Invalid params');
  };
}

/** The fake RPC's methods by name, such as `{ getBalance: rpcMethod(…) }`. */
export type RpcMethods = Readonly<Record<string, ReturnType<typeof rpcMethod>>>;

/**
 * The JSON-RPC reply of the fake RPC on `network` to `body`, a request it
 * parsed from JSON, answered from `methods`: `{ jsonrpc, id, result }`, or
 * `{ jsonrpc, id, error }` for a request that is not JSON-RPC, a method not
 * in `methods` ("Method not found"), or a method that replied with an error.
 * @example
 * await answerRpcRequest('devnet', SOLANA_METHODS, {
 *   jsonrpc: '2.0', id: 1, method: 'getBalance', params: [account],
 * }); // { jsonrpc: '2.0', id: 1, result: { context, value: 1500000000 } }
 */
export async function answerRpcRequest(
  network: SolanaNetwork,
  methods: RpcMethods,
  body: unknown,
) {
  if (!isJsonRpcPayload(body))
    return {
      jsonrpc: '2.0',
      id: null,
      error: {
        code: SOLANA_ERROR__JSON_RPC__INVALID_REQUEST,
        message: 'Invalid request',
      },
    };
  // Kit's check leaves out `id`, which the reply echoes back.
  const id =
    'id' in body && (typeof body.id === 'string' || typeof body.id === 'number')
      ? body.id
      : null;
  const method = Object.hasOwn(methods, body.method)
    ? methods[body.method]
    : undefined;
  if (method === undefined)
    return {
      jsonrpc: '2.0',
      id,
      error: {
        code: SOLANA_ERROR__JSON_RPC__METHOD_NOT_FOUND,
        message: 'Method not found',
      },
    };
  const answer = await method(network, body.params);
  const error = errorOf(answer);
  return error === undefined
    ? { jsonrpc: '2.0', id, result: answer }
    : { jsonrpc: '2.0', id, error };
}
