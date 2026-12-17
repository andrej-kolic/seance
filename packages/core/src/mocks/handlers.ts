/**
 * MSW handlers for every fake API, with no browser or Node code, so the unit
 * tests' setup (`./msw-node.ts`) and the E2E tests' (`@msw/playwright`) share
 * them; the app's own mock answers in memory instead (`./connection.ts`).
 * Each feature's handlers are in its own folder, as `../<feature>/mocks.ts`,
 * and `./rpc-methods.ts` puts their RPC methods in one table.
 */

import { solanaHandlers } from '../solana/mocks/handlers';
import type { RpcUrls } from '../solana/networks';
import { RPC_METHOD_TABLE } from './rpc-methods';

export { tokenAccountAddress } from '../solana/mocks/account-methods';
export { failRpcMethod } from '../solana/mocks/handlers';
export { resetNfts, type FakeNft } from '../nfts/mocks';

/**
 * Every RPC method the fake answers over HTTP. The E2E tests fail on any
 * other, which the fake answers with a JSON-RPC error the page may not show.
 */
export const RPC_METHODS: readonly string[] = Object.keys(RPC_METHOD_TABLE);
export {
  resetBalances,
  resetTokens,
  resetTransactions,
  type FakeToken,
  type FakeTransaction,
  type FakeTransfer,
} from '../solana/mocks/fake-ledger';

/** Where each fake API answers: the addresses the API functions are given. */
export interface MockUrls {
  /** A fake Solana RPC at each network's address. */
  rpcUrls: RpcUrls;
}

/** Creates every fake API at its address in `urls`. */
export function createHandlers({ rpcUrls }: MockUrls) {
  return solanaHandlers(rpcUrls, RPC_METHOD_TABLE);
}
