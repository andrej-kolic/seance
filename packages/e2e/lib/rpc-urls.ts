/**
 * This file says which Solana RPC addresses the tested app uses: a URL per
 * network, or `mock` for the fake RPC built into the app.
 */

import type { SolanaNetwork } from '@repo/core';

// Placeholders that no real server answers: the tests' fake RPC answers them.
// Mainnet's matches packages/web/.env.features, the only build that sets it.
const PLACEHOLDER = 'https://rpc.example.test';

/**
 * The RPC addresses the tested app was built with. Set
 * `APP_REACT_RPC_URL_DEVNET`, `_TESTNET` or `_MAINNET` in the shell to change
 * one. If you test an app that is already running (`TARGET_URL`), set them to
 * the values that app was built with.
 */
export const RPC_URLS: Readonly<Record<SolanaNetwork, string>> = {
  devnet: process.env.APP_REACT_RPC_URL_DEVNET || `${PLACEHOLDER}/devnet`,
  testnet: process.env.APP_REACT_RPC_URL_TESTNET || `${PLACEHOLDER}/testnet`,
  mainnet: process.env.APP_REACT_RPC_URL_MAINNET || `${PLACEHOLDER}/mainnet`,
};

/**
 * True when the app uses the fake RPC built into it: only the `@in-app-mock`
 * tests run, and the tests' own fake RPC answers only the addresses that
 * aren't `mock`.
 */
export const IN_APP_MOCK =
  RPC_URLS.devnet === 'mock' || RPC_URLS.testnet === 'mock';
