/**
 * MSW handlers for every fake API, with no browser or Node code, so every
 * environment's setup (`./msw-browser.ts`, `./msw-node.ts`, a later mobile one)
 * shares them. Each feature's handlers are in its own folder, as
 * `../<feature>/mocks.ts`.
 */

import { NFT_RPC_METHODS, nftHandlers } from '../nfts/mocks';
import {
  RPC_METHODS as WALLET_RPC_METHODS,
  walletHandlers,
} from '../wallet/mocks';
import type { RpcUrls } from '../wallet/networks';

export { failRpcMethod, tokenAccountAddress } from '../wallet/mocks';
export { resetNfts, type FakeNft } from '../nfts/mocks';

/**
 * Every RPC method the fake answers over HTTP. The E2E tests fail on any
 * other, which the fake answers with a JSON-RPC error the page may not show.
 */
export const RPC_METHODS: readonly string[] = [
  ...WALLET_RPC_METHODS,
  ...NFT_RPC_METHODS,
];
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
  // NFTs first: their handler answers only getAssetsByOwner and passes every
  // other method on to the wallet's, which answers the rest.
  return [...nftHandlers(rpcUrls), ...walletHandlers(rpcUrls)];
}
