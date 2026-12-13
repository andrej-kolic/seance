/**
 * MSW handlers for every fake API, with no browser or Node code, so every
 * environment's setup (`./msw-browser.ts`, `./msw-node.ts`, a later mobile one)
 * shares them. Each feature's handlers are in its own folder, as
 * `../<feature>/mocks.ts`; a Solana RPC method is an entry in that feature's
 * table of methods, such as `NFT_METHODS`.
 */

import { NFT_METHODS } from '../nfts/mocks';
import { SOLANA_METHODS, solanaHandlers } from '../solana/mocks/handlers';
import type { RpcUrls } from '../solana/networks';

export { tokenAccountAddress } from '../solana/mocks/account-methods';
export { failRpcMethod } from '../solana/mocks/handlers';
export { resetNfts, type FakeNft } from '../nfts/mocks';

// Every feature's fake RPC methods, answered at each network's RPC address.
const RPC_METHOD_TABLE = { ...SOLANA_METHODS, ...NFT_METHODS };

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
