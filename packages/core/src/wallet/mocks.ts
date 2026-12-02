/**
 * Fake Solana RPC for the in-app mock, unit tests and E2E tests, one per
 * network. Every account holds 1.5 SOL on every network until `resetBalances`
 * gives it another balance, so any wallet that connects shows one.
 */

import {
  isAddress,
  isJsonRpcPayload,
  SOLANA_ERROR__JSON_RPC__INVALID_PARAMS,
  SOLANA_ERROR__JSON_RPC__INVALID_REQUEST,
  SOLANA_ERROR__JSON_RPC__METHOD_NOT_FOUND,
} from '@solana/kit';
import { http, HttpResponse } from 'msw';
import * as z from 'zod';
import { SOLANA_NETWORKS, type RpcUrls, type SolanaNetwork } from './networks';

const SAMPLE_LAMPORTS = 1_500_000_000n;

/**
 * The RPC methods the fake answers. The E2E tests fail on any other, which
 * the fake answers with a JSON-RPC error the page may not show.
 */
export const RPC_METHODS: readonly string[] = ['getBalance'];

const addressSchema = z.string().refine(isAddress);

// getBalance's params: the address, then an optional config.
const getBalanceParamsSchema = z.tuple([addressSchema]).rest(z.unknown());

type Balances = Readonly<Record<string, bigint>>;

let balances: Balances = {};
let networkBalances: Readonly<Partial<Record<SolanaNetwork, Balances>>> = {};

/**
 * Gives each address in `accounts` its balance in lamports on every network,
 * and each address in `byNetwork[network]` its balance on that network only,
 * which wins. Every other address holds 1.5 SOL. Tests call it before each
 * test.
 * @example resetBalances({ [address]: 2n }, { testnet: { [address]: 5n } })
 */
export function resetBalances(
  accounts: Balances = {},
  byNetwork: Readonly<Partial<Record<SolanaNetwork, Balances>>> = {},
): void {
  balances = accounts;
  networkBalances = byNetwork;
}

function balanceOf(network: SolanaNetwork, account: string): bigint {
  return (
    networkBalances[network]?.[account] ?? balances[account] ?? SAMPLE_LAMPORTS
  );
}

// The request's JSON body, or undefined when it is not JSON, so the JSON-RPC
// check fails and the handler replies with an error.
async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

function rpcError(id: string | number | null, code: number, message: string) {
  return HttpResponse.json({ jsonrpc: '2.0', id, error: { code, message } });
}

/**
 * Creates a fake Solana RPC at each network's address in `rpcUrls`: one POST
 * address for every method, as JSON-RPC has. Unknown methods get JSON-RPC's
 * "Method not found" error, so the call that sent one throws.
 */
export function walletHandlers(rpcUrls: RpcUrls) {
  return SOLANA_NETWORKS.flatMap((network) => {
    const rpcUrl = rpcUrls[network];
    return rpcUrl === undefined ? [] : [rpcHandler(network, rpcUrl)];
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
          result: { context: { slot: 1 }, value: Number(lamports) },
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
