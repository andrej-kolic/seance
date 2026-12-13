/**
 * Fake Solana RPC for the in-app mock, unit tests and E2E tests, one per
 * network: one HTTP handler that answers each method from a table of
 * `rpcMethod`s, and the WebSocket that confirms a send in
 * `./subscriptions.ts`. Both answer from the fake chain in `./fake-ledger.ts`.
 */

import {
  isJsonRpcPayload,
  SOLANA_ERROR__JSON_RPC__INVALID_REQUEST,
  SOLANA_ERROR__JSON_RPC__METHOD_NOT_FOUND,
} from '@solana/kit';
import { http, HttpResponse } from 'msw';
import { SOLANA_NETWORKS, type RpcUrls, type SolanaNetwork } from '../networks';
import { ACCOUNT_METHODS } from './account-methods';
import { errorOf, type RpcMethods } from './json-rpc';
import { subscriptionsHandler } from './subscriptions';
import { TRANSACTION_METHODS } from './transaction-methods';

/**
 * The methods of the account and its sends. A feature that answers more, such
 * as the NFTs' `getAssetsByOwner`, adds its own table to these in
 * `createHandlers` (`../../mocks/handlers.ts`).
 * Its WebSocket at the same address (`ws` for `http`) answers the
 * subscriptions that confirm a send: `signatureSubscribe` and `slotSubscribe`.
 */
export const SOLANA_METHODS = {
  ...ACCOUNT_METHODS,
  ...TRANSACTION_METHODS,
} satisfies RpcMethods;

// The request's JSON body, or undefined when it is not JSON, so the JSON-RPC
// check fails and the handler replies with an error.
async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

/**
 * Creates a fake Solana RPC at each network's address in `rpcUrls`: one POST
 * address for every method in `methods`, as JSON-RPC has. Other methods get
 * JSON-RPC's "Method not found" error, so the call that sent one throws.
 */
export function solanaHandlers(rpcUrls: RpcUrls, methods: RpcMethods) {
  return SOLANA_NETWORKS.flatMap((network) => {
    const rpcUrl = rpcUrls[network];
    return rpcUrl === undefined
      ? []
      : [
          rpcHandler(network, rpcUrl, methods),
          subscriptionsHandler(network, rpcUrl),
        ];
  });
}

function rpcHandler(
  network: SolanaNetwork,
  rpcUrl: string,
  methods: RpcMethods,
) {
  return http.post(rpcUrl, async ({ request }) => {
    const body = await readJson(request);
    if (!isJsonRpcPayload(body))
      return HttpResponse.json({
        jsonrpc: '2.0',
        id: null,
        error: {
          code: SOLANA_ERROR__JSON_RPC__INVALID_REQUEST,
          message: 'Invalid request',
        },
      });
    // Kit's check leaves out `id`, which the reply echoes back.
    const id =
      'id' in body &&
      (typeof body.id === 'string' || typeof body.id === 'number')
        ? body.id
        : null;
    const method = Object.hasOwn(methods, body.method)
      ? methods[body.method]
      : undefined;
    if (method === undefined)
      return HttpResponse.json({
        jsonrpc: '2.0',
        id,
        error: {
          code: SOLANA_ERROR__JSON_RPC__METHOD_NOT_FOUND,
          message: 'Method not found',
        },
      });
    const answer = await method(network, body.params);
    const error = errorOf(answer);
    return HttpResponse.json(
      error === undefined
        ? { jsonrpc: '2.0', id, result: answer }
        : { jsonrpc: '2.0', id, error },
    );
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
