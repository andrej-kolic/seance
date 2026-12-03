/**
 * Fake Solana RPC for the in-app mock, unit tests and E2E tests, one per
 * network. Every account holds 1.5 SOL and has three sample transactions on
 * every network until `resetBalances` or `resetTransactions` gives it others,
 * so any wallet that connects shows some.
 */

import {
  getBase58Decoder,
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
export const RPC_METHODS: readonly string[] = [
  'getBalance',
  'getSignaturesForAddress',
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

/** A transaction the fake RPC lists for an account, newest first. */
export type FakeTransaction = Readonly<{
  signature: string;
  /** Seconds since 1970, or null for a transaction with no block time. */
  blockTime: number | null;
  failed?: boolean;
}>;

// A valid signature: 64 bytes, all `byte`, in base58.
function sampleSignature(byte: number): string {
  return getBase58Decoder().decode(new Uint8Array(64).fill(byte));
}

const SAMPLE_TRANSACTIONS: readonly FakeTransaction[] = [
  { signature: sampleSignature(1), blockTime: Date.UTC(2026, 11, 3, 9) / 1000 },
  {
    signature: sampleSignature(2),
    blockTime: Date.UTC(2026, 11, 2, 15, 30) / 1000,
    failed: true,
  },
  { signature: sampleSignature(3), blockTime: Date.UTC(2026, 11, 1, 8) / 1000 },
];

type Transactions = Readonly<Record<string, readonly FakeTransaction[]>>;

let transactions: Transactions = {};
let networkTransactions: Readonly<
  Partial<Record<SolanaNetwork, Transactions>>
> = {};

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

/**
 * Gives each address in `accounts` its transactions on every network, and
 * each address in `byNetwork[network]` its transactions on that network only,
 * which wins. Every other address has three sample transactions. Tests call it
 * before each test.
 * @example resetTransactions({}, { testnet: { [address]: [] } })
 */
export function resetTransactions(
  accounts: Transactions = {},
  byNetwork: Readonly<Partial<Record<SolanaNetwork, Transactions>>> = {},
): void {
  transactions = accounts;
  networkTransactions = byNetwork;
}

function transactionsOf(
  network: SolanaNetwork,
  account: string,
): readonly FakeTransaction[] {
  return (
    networkTransactions[network]?.[account] ??
    transactions[account] ??
    SAMPLE_TRANSACTIONS
  );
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
