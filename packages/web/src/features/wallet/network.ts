/**
 * The networks this build lets the user pick, and the one in use.
 */

import { networkFor, networksWithRpc } from '@repo/core';
import { rpcUrls } from '../../config/rpc';
import { useSettings } from '../../stores/settings';

/** The networks this build has an RPC address for, in the page's order. */
export const availableNetworks = networksWithRpc(rpcUrls);

/**
 * The network the user picked and its RPC address, or devnet's when this
 * build has no address for it (see `networkFor` in @repo/core).
 */
export function useSelectedNetwork() {
  return networkFor(
    useSettings((state) => state.network),
    rpcUrls,
  );
}
