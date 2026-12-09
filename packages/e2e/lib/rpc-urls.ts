/**
 * This file says which Solana RPC addresses the tested app uses: a URL per
 * network, or `mock` for the fake RPC built into the app.
 */

import { join } from 'node:path';
import type { SolanaNetwork } from '@repo/core';
import { readEnvFiles } from '@repo/dev-tools/config/environment';
import { packageDir } from '@repo/dev-tools/config/package-dir';
import { envDir } from '@repo/web/tooling';
import { PROFILE } from './build-profile';

const values = readEnvFiles({
  envDir: join(packageDir('@repo/web/tooling', import.meta.url), envDir),
  buildEnvironment: process.env.BUILD_ENVIRONMENT ?? '',
  // `.env.profile` loads after `.env.dev-server`, so a dev server under test
  // (`TARGET_URL`) gets the same addresses as a build.
  devServer: false,
  profile: PROFILE,
});

// An empty address would make the tests answer every request, the app's own
// files included, and fail with errors that don't name the cause.
function requireValue(key: string) {
  const value = values[key];
  if (!value) {
    throw new Error(
      `${key} is empty: set it in packages/web/.env.profile, or in the shell to the value a running app (TARGET_URL) was built with.`,
    );
  }
  return value;
}

const mainnet = values.APP_REACT_RPC_URL_MAINNET;

/**
 * The RPC addresses the tested app was built with:
 * `APP_REACT_RPC_URL_DEVNET`, `_TESTNET` and `_MAINNET` from the shell, else
 * from web's `.env.profile`, as the build gets them
 * (docs/rpc.md#checks-build-with-placeholder-addresses):
 * `{ devnet: 'https://rpc.example.test/devnet', ... }`.
 * No `mainnet` key when `APP_REACT_RPC_URL_MAINNET` is empty, as in a build
 * that doesn't list mainnet.
 * If you test an app that is already running (`TARGET_URL`), set them in the
 * shell to the values that app was built with.
 */
export const RPC_URLS: Readonly<
  Record<'devnet' | 'testnet', string> & Partial<Record<SolanaNetwork, string>>
> = {
  devnet: requireValue('APP_REACT_RPC_URL_DEVNET'),
  testnet: requireValue('APP_REACT_RPC_URL_TESTNET'),
  ...(mainnet ? { mainnet } : {}),
};

/**
 * True when the app uses the fake RPC built into it: only the `@in-app-mock`
 * tests run, and the tests' own fake RPC answers only the addresses that
 * aren't `mock`.
 */
export const IN_APP_MOCK =
  RPC_URLS.devnet === 'mock' || RPC_URLS.testnet === 'mock';
