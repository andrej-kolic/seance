/**
 * The JSON-RPC parts every fake RPC method shares: how a method reads its
 * params and how it replies with an error. Each method is one `rpcMethod`
 * entry in a table, such as `ACCOUNT_METHODS` in `./account-methods.ts`, and
 * `rpcHandler` in `./handlers.ts` answers every request from that table.
 */

import { SOLANA_ERROR__JSON_RPC__INVALID_PARAMS } from '@solana/kit';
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

/**
 * The `error` member of the reply when a method returned `value` from
 * `jsonRpcError`, or undefined when `value` is its `result`.
 */
export function errorOf(value: unknown): unknown {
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
