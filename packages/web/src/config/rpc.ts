/**
 * The Solana RPC address of each network this build has one for, passed to
 * every `@repo/core` RPC function. A network set to "mock" is answered at
 * `/api/<network>` on the app's own address, by the mocked RPC
 * (`app/optional-features.ts`). Why one per network:
 * docs/decisions/0005-page-picks-the-solana-network.md
 * Each address is absolute: a send's WebSocket (`ws` for `http`) needs one.
 */

import type { RpcUrls, SolanaNetwork } from '@repo/core';

function rpcUrl(network: SolanaNetwork, value: string): string {
  return value === 'mock'
    ? new URL(`/api/${network}`, globalThis.location.origin).href
    : value;
}

/** Devnet and testnet always have an address; mainnet only when it is set. */
export const rpcUrls: Readonly<{
  devnet: string;
  testnet: string;
  mainnet?: string;
}> = {
  devnet: rpcUrl('devnet', import.meta.env.APP_REACT_RPC_URL_DEVNET),
  testnet: rpcUrl('testnet', import.meta.env.APP_REACT_RPC_URL_TESTNET),
  ...(import.meta.env.APP_REACT_RPC_URL_MAINNET && {
    mainnet: import.meta.env.APP_REACT_RPC_URL_MAINNET,
  }),
};

/**
 * The WebSocket address of each network whose sends are confirmed somewhere
 * other than its RPC address with `ws` for `http`. Only mainnet can have one.
 * Why mainnet's goes elsewhere:
 * docs/decisions/0010-mainnet-rpc-via-seance-api-and-publicnode.md
 */
export const rpcSubscriptionsUrls: Readonly<
  Partial<Record<SolanaNetwork, string>>
> = {
  ...(import.meta.env.APP_REACT_RPC_SUBSCRIPTIONS_URL_MAINNET && {
    mainnet: import.meta.env.APP_REACT_RPC_SUBSCRIPTIONS_URL_MAINNET,
  }),
};

// Each import.meta.env read is written out in full: the bundlers replace only
// those, not a destructured one.

/** The networks set to "mock", at the addresses the mocked RPC answers. */
export const mockedRpcUrls: RpcUrls = {
  ...(import.meta.env.APP_REACT_RPC_URL_DEVNET === 'mock' && {
    devnet: rpcUrls.devnet,
  }),
  ...(import.meta.env.APP_REACT_RPC_URL_TESTNET === 'mock' && {
    testnet: rpcUrls.testnet,
  }),
};
