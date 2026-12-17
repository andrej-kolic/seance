/**
 * Fake Solana RPC for the in-app mock, unit tests and E2E tests, one per
 * network: one HTTP handler that answers each method from a table of
 * `rpcMethod`s, and the WebSocket that confirms a send in
 * `./subscriptions.ts`. Both answer from the fake chain in `./fake-ledger.ts`.
 */

import { isJsonRpcPayload } from '@solana/kit';
import { http, HttpResponse } from 'msw';
import { SOLANA_NETWORKS, type RpcUrls, type SolanaNetwork } from '../networks';
import { answerRpcRequest, type RpcMethods } from './json-rpc';
import { subscriptionsHandler } from './subscriptions';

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
  return http.post(rpcUrl, async ({ request }) =>
    HttpResponse.json(
      await answerRpcRequest(network, methods, await readJson(request)),
    ),
  );
}

/**
 * A handler that answers `method` at `rpcUrl` with HTTP 500, or `status`, and
 * passes every other method on to the fake RPC; with `once`, only the first
 * such request. `{ status: 429 }` refuses it as a rate-limited RPC does.
 * Add it with `server.use` or `network.use`, so it runs before the fake.
 */
export function failRpcMethod(
  rpcUrl: string,
  method: string,
  { once = false, status = 500 }: { once?: boolean; status?: number } = {},
) {
  let failed = false;
  // Not MSW's own `once`: it is used up by the first request of any method.
  return http.post(rpcUrl, async ({ request }) => {
    const body = await readJson(request.clone());
    if (!isJsonRpcPayload(body) || body.method !== method) return undefined;
    // Checked after the await, so of two overlapping requests only one fails.
    if (once && failed) return undefined;
    failed = true;
    return new HttpResponse(null, { status });
  });
}
