/**
 * The in-app mock's connection to a network: the fake RPC answers it in
 * memory, from the same fake chain and methods as the MSW handlers that unit
 * and E2E tests use (`./handlers.ts`), with no MSW in the page.
 */

import { createSolanaRpcFromTransport } from '@solana/kit';
import type { SolanaConnection } from '../solana/connection';
import type { SolanaNetwork } from '../solana/networks';
import { createMockRpcSubscriptions } from '../solana/mocks/rpc-subscriptions';
import { createMockRpcTransport } from '../solana/mocks/rpc-transport';
import { RPC_METHOD_TABLE } from './rpc-methods';

/**
 * The fake RPC of `network`, answered in memory: every method and
 * subscription the MSW handlers answer, from the same fake chain, so a send
 * through it moves the fake balances and its `signatureSubscribe` confirms.
 */
export function mockConnection(network: SolanaNetwork): SolanaConnection {
  const transport = createMockRpcTransport(network, RPC_METHOD_TABLE);
  return {
    network,
    mocked: true,
    transport,
    rpc: createSolanaRpcFromTransport(transport),
    rpcSubscriptions: createMockRpcSubscriptions(network),
  };
}
