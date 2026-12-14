/**
 * The network store, saved in `localStorage`, the networks this build lets the
 * user pick, and the one in use.
 */

import { useStore } from 'zustand';
import {
  connectionFor,
  createNetworkStore,
  networksWithRpc,
  type NetworkState,
} from '@repo/core';
import { connections } from '../../config/rpc';

export const networkStore = createNetworkStore(localStorage);

/**
 * The part of the network store `selector` picks; the component re-renders
 * when it changes.
 */
export function useNetwork<T>(selector: (state: NetworkState) => T): T {
  return useStore(networkStore, selector);
}

/** The networks this build has a connection for, in the page's order. */
export const availableNetworks = networksWithRpc(connections);

/**
 * The connection of the network the user picked, or devnet's when this build
 * has none for it (see `connectionFor` in @repo/core).
 */
export function useSelectedConnection() {
  return connectionFor(
    useNetwork((state) => state.network),
    connections,
  );
}
