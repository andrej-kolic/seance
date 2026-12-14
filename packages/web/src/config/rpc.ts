/**
 * The Solana connection of each network this build has an RPC address for,
 * which every `@repo/core` RPC function takes. A network set to "mock" gets
 * the mocked RPC's connection, which answers in memory, with no request
 * leaving the page. Why one per network:
 * docs/decisions/0017-connection-per-network-mock-in-memory.md
 * A real network's address is absolute: a send's WebSocket (`ws` for `http`)
 * needs one.
 */

import { getLogger } from '@repo/commons';
import {
  realConnection,
  type SolanaConnections,
  type SolanaNetwork,
} from '@repo/core';
import {
  createSolanaRpcFromTransport,
  createSolanaRpcSubscriptionsFromTransport,
  type RpcTransport,
} from '@solana/kit';

const log = getLogger('web:config:rpc');

// Each import.meta.env read is written out in full: the bundlers replace only
// those, not a destructured one, and drop `mockConnection` when every call to
// it is behind a comparison that is false, so a build without "mock" ships
// none of the mock's code.

/**
 * A mocked network's connection when the mock's code did not load, such as
 * when a redeploy replaced its file under an open tab: every RPC call and
 * subscription fails with `error`, and the page still renders.
 */
function failedMockConnection(network: SolanaNetwork, error: unknown) {
  const transport: RpcTransport = () => Promise.reject(error);
  return {
    network,
    mocked: true,
    transport,
    rpc: createSolanaRpcFromTransport(transport),
    rpcSubscriptions: createSolanaRpcSubscriptionsFromTransport(() =>
      Promise.reject(error),
    ),
  };
}

/**
 * The mocked RPC's connection to `network`. A failed load of the mock's code
 * would stop the apps from rendering, since they all import this file; caught,
 * only the network's RPC calls fail.
 */
async function mockConnection(network: SolanaNetwork) {
  try {
    return (await import('@repo/core/mocks/connection')).mockConnection(
      network,
    );
  } catch (error) {
    log.error(`The mocked RPC of ${network} did not load:`, error);
    return failedMockConnection(network, error);
  }
}

/**
 * Devnet and testnet always have a connection; mainnet only when its address
 * is set. A real mainnet's WebSocket goes to its own address when one is set.
 * Why: docs/decisions/0010-mainnet-rpc-via-seance-api-and-publicnode.md
 */
export const connections: SolanaConnections = {
  devnet:
    import.meta.env.APP_REACT_RPC_URL_DEVNET === 'mock'
      ? await mockConnection('devnet')
      : realConnection('devnet', import.meta.env.APP_REACT_RPC_URL_DEVNET),
  testnet:
    import.meta.env.APP_REACT_RPC_URL_TESTNET === 'mock'
      ? await mockConnection('testnet')
      : realConnection('testnet', import.meta.env.APP_REACT_RPC_URL_TESTNET),
  ...(import.meta.env.APP_REACT_RPC_URL_MAINNET === 'mock'
    ? { mainnet: await mockConnection('mainnet') }
    : import.meta.env.APP_REACT_RPC_URL_MAINNET && {
        mainnet: realConnection(
          'mainnet',
          import.meta.env.APP_REACT_RPC_URL_MAINNET,
          import.meta.env.APP_REACT_RPC_SUBSCRIPTIONS_URL_MAINNET,
        ),
      }),
};
