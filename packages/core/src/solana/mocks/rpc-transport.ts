/**
 * The fake RPC as an in-memory Kit transport, for the in-app mock: it answers
 * each request from a method table with no HTTP request, so the page needs no
 * MSW.
 */

import type { RpcResponse, RpcTransport } from '@solana/kit';
import {
  parseJsonWithBigInts,
  stringifyJsonWithBigInts,
} from '@solana/rpc-spec-types';
import type { SolanaNetwork } from '../networks';
import { answerRpcRequest, type RpcMethods } from './json-rpc';
import { SOLANA_METHODS } from './methods';

/**
 * A transport that answers each request on `network` from `methods`, as the
 * fake RPC's HTTP handler does. The request and the reply go through JSON as
 * Kit's HTTP transport sends them: a Solana method's integers come back as
 * BigInts, such as `getBalance`'s `value: 1500000000n`, and another method's,
 * such as the DAS API's `getAssetsByOwner`, as numbers.
 * @example
 * const rpc = createSolanaRpcFromTransport(
 *   createMockRpcTransport('devnet', SOLANA_METHODS),
 * );
 * await rpc.getBalance(account).send(); // { context, value: 1500000000n }
 */
export function createMockRpcTransport(
  network: SolanaNetwork,
  methods: RpcMethods,
): RpcTransport {
  return async <TResponse>({
    payload,
  }: Parameters<RpcTransport>[0]): Promise<RpcResponse<TResponse>> => {
    const request: unknown = JSON.parse(stringifyJsonWithBigInts(payload));
    const reply = JSON.stringify(
      await answerRpcRequest(network, methods, request),
    );
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Kit's own HTTP transport returns the parsed reply unchecked, as this does
    return (
      isSolanaMethod(request) ? parseJsonWithBigInts(reply) : JSON.parse(reply)
    ) as RpcResponse<TResponse>;
  };
}

// Kit's HTTP transport reads integers as BigInts only for Solana's own
// methods; every Solana method the fake answers is in SOLANA_METHODS.
function isSolanaMethod(request: unknown): boolean {
  return (
    typeof request === 'object' &&
    request !== null &&
    'method' in request &&
    typeof request.method === 'string' &&
    Object.hasOwn(SOLANA_METHODS, request.method)
  );
}
