/**
 * The network store, saved in `localStorage`, the networks this build lets the
 * user pick, and the one in use.
 */

import { useStore } from 'zustand';
import {
  createNetworkStore,
  networkFor,
  networksWithRpc,
  type NetworkState,
} from '@repo/core';
import { rpcUrls } from '../../config/rpc';

export const networkStore = createNetworkStore(localStorage);

/**
 * The part of the network store `selector` picks; the component re-renders
 * when it changes.
 */
export function useNetwork<T>(selector: (state: NetworkState) => T): T {
  return useStore(networkStore, selector);
}

/** The networks this build has an RPC address for, in the page's order. */
export const availableNetworks = networksWithRpc(rpcUrls);

/**
 * The network the user picked and its RPC address, or devnet's when this
 * build has no address for it (see `networkFor` in @repo/core).
 */
export function useSelectedNetwork() {
  return networkFor(
    useNetwork((state) => state.network),
    rpcUrls,
  );
}
