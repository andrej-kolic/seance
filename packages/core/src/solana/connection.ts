/**
 * How every feature reaches one network's Solana RPC: a connection, built once
 * per network by the client, which core's API functions take in place of an
 * RPC address. A mocked network's connection answers in memory
 * (`../mocks/connection.ts`), so no page or process needs MSW for it.
 */

import {
  createDefaultRpcTransport,
  createSolanaRpcFromTransport,
  createSolanaRpcSubscriptions,
  type RpcSubscriptions,
  type RpcTransport,
  type SolanaRpcSubscriptionsApi,
} from '@solana/kit';
import type { SolanaNetwork } from './networks';

/**
 * One network's RPC, real or mocked:
 *
 * ```ts
 * {
 *   network: 'devnet',
 *   mocked: false,
 *   transport,        // sends any JSON-RPC request, such as the DAS API's
 *   rpc,              // Solana's methods over `transport`
 *   rpcSubscriptions, // the WebSocket that confirms a send
 * }
 * ```
 */
export interface SolanaConnection {
  readonly network: SolanaNetwork;
  /** True when the in-app mock answers, so no real network is reached. */
  readonly mocked: boolean;
  /**
   * The transport `rpc` sends through; a client for another JSON-RPC API on
   * the same RPC, such as the DAS API's (`../nfts/das.ts`), sends through it
   * too.
   */
  readonly transport: RpcTransport;
  readonly rpc: ReturnType<typeof createSolanaRpcFromTransport<RpcTransport>>;
  readonly rpcSubscriptions: RpcSubscriptions<SolanaRpcSubscriptionsApi>;
}

/**
 * The connection to the real RPC of `network` at `rpcUrl`. Its subscriptions
 * use `rpcSubscriptionsUrl`, or `rpcUrl` with `ws` for `http` when it is
 * unset, such as `wss://api.devnet.solana.com` for
 * `https://api.devnet.solana.com`.
 */
export function realConnection(
  network: SolanaNetwork,
  rpcUrl: string,
  rpcSubscriptionsUrl = rpcUrl.replace(/^http/, 'ws'),
): SolanaConnection {
  const transport = createDefaultRpcTransport({ url: rpcUrl });
  return {
    network,
    mocked: false,
    transport,
    rpc: createSolanaRpcFromTransport(transport),
    rpcSubscriptions: createSolanaRpcSubscriptions(rpcSubscriptionsUrl),
  };
}

/**
 * The connection of each network a client has one for; devnet always has
 * one.
 */
export interface SolanaConnections {
  readonly devnet: SolanaConnection;
  readonly testnet?: SolanaConnection;
  readonly mainnet?: SolanaConnection;
}

/**
 * The connection of the `saved` network, or devnet's when `connections` has
 * none for it. The caller keeps the saved choice, so a client that has a
 * connection for it uses it again.
 * @example
 * connectionFor('mainnet', { devnet }); // devnet
 */
export function connectionFor(
  saved: SolanaNetwork,
  connections: SolanaConnections,
): SolanaConnection {
  return connections[saved] ?? connections.devnet;
}
