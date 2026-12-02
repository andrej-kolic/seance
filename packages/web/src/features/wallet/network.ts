/**
 * The networks this build lets the user pick, and the one in use.
 */

import { SOLANA_NETWORKS, type SolanaNetwork } from '@repo/core';
import { rpcUrls } from '../../config/rpc';
import { useSettings } from '../../stores/settings';

/** The networks this build has an RPC address for, in the page's order. */
export const availableNetworks: readonly SolanaNetwork[] =
  SOLANA_NETWORKS.filter((network) => rpcUrls[network] !== undefined);

/**
 * The saved network and its RPC address, or devnet's when this build has no
 * address for it; the saved choice is kept for a build that has one.
 */
export function networkFor(saved: SolanaNetwork): {
  network: SolanaNetwork;
  rpcUrl: string;
} {
  const rpcUrl = rpcUrls[saved];
  return rpcUrl === undefined
    ? { network: 'devnet', rpcUrl: rpcUrls.devnet }
    : { network: saved, rpcUrl };
}

/** The network the user picked, as `networkFor` resolves it. */
export function useSelectedNetwork() {
  return networkFor(useSettings((state) => state.network));
}
