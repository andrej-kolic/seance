import { getLogger } from '@repo/commons';
import { SOLANA_CHAINS, SOLANA_NETWORKS } from '@repo/core';
import type { RootOptions } from 'react-dom/client';
import { connections } from '../config/rpc';
import { errorReportingHandlers } from '../error-reporting';

const log = getLogger('web:app:optional-features');

/**
 * Lists the "Demo wallet" next to Phantom, so a build that mocks the RPC works
 * without the extension. It accepts only the mocked networks: its key is
 * public in the repo, so it must never sign for a real RPC. With devnet mocked
 * and mainnet real, the page lists it on devnet and not on mainnet.
 */
async function installDemoWallet() {
  const { DEMO_WALLET_KEY, FAKE_WALLET_NAME, installFakeWallet } =
    await import('@repo/core/mocks/fake-wallet');
  installFakeWallet({
    key: DEMO_WALLET_KEY,
    name: FAKE_WALLET_NAME,
    chains: SOLANA_NETWORKS.filter(
      (network) => connections[network]?.mocked,
    ).map((network) => SOLANA_CHAINS[network]),
  });
}

/**
 * `createRoot` options that report React's caught, uncaught and recoverable
 * errors to Sentry.
 * Empty in the dev server and in builds without `APP_REACT_SENTRY_DSN`, which
 * then ship no Sentry code.
 */
export const rootOptions: RootOptions = {};

if (import.meta.env.PROD && import.meta.env.APP_REACT_SENTRY_DSN) {
  Object.assign(
    rootOptions,
    errorReportingHandlers(import('../error-reporting/sentry')),
  );
}

// Before the first render, so the Connect menu lists the Demo wallet from
// the start. Builds with no network set to "mock" ship none of its code.
if (
  import.meta.env.APP_REACT_RPC_URL_DEVNET === 'mock' ||
  import.meta.env.APP_REACT_RPC_URL_TESTNET === 'mock' ||
  import.meta.env.APP_REACT_RPC_URL_MAINNET === 'mock'
) {
  try {
    await installDemoWallet();
  } catch (error) {
    // An error here would stop the apps from rendering; caught, the page
    // renders without the Demo wallet.
    log.error('The Demo wallet did not start:', error);
  }
}
