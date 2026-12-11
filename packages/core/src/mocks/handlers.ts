/**
 * MSW handlers for every fake API, with no browser or Node code, so every
 * environment's setup (`./msw-browser.ts`, `./msw-node.ts`, a later mobile one)
 * shares them. Each feature's handlers are in its own folder, as
 * `../<feature>/mocks.ts`.
 */

import { walletHandlers } from '../wallet/mocks';
import type { RpcUrls } from '../wallet/networks';

export {
  failRpcMethod,
  RPC_METHODS,
  tokenAccountAddress,
} from '../wallet/mocks';
export {
  resetBalances,
  resetTokens,
  resetTransactions,
  type FakeToken,
  type FakeTransaction,
} from '../wallet/fake-ledger';

/** Where each fake API answers: the addresses the API functions are given. */
export interface MockUrls {
  /** A fake Solana RPC at each network's address. */
  rpcUrls: RpcUrls;
}

/** Creates every fake API at its address in `urls`. */
export function createHandlers({ rpcUrls }: MockUrls) {
  return [...walletHandlers(rpcUrls)];
}
