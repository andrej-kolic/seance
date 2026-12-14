import { getLogger } from '@repo/commons';
import { networksWithRpc, SOLANA_CHAINS } from '@repo/core';
import type { RootOptions } from 'react-dom/client';
import { mockedRpcUrls } from '../config/rpc';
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
    chains: networksWithRpc(mockedRpcUrls).map(
      (network) => SOLANA_CHAINS[network],
    ),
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

// Before the first render, as MSW's docs show (https://mswjs.io/docs/integrations/browser): the apps import this
// file, so they render only once the mocked RPC answers requests. Builds with
// no network set to "mock" ship no MSW code.
if (
  import.meta.env.APP_REACT_RPC_URL_DEVNET === 'mock' ||
  import.meta.env.APP_REACT_RPC_URL_TESTNET === 'mock'
) {
  try {
    const { createWorker } = await import('@repo/core/mocks/browser');
    // The worker sees every request the page makes (scripts, images, Sentry
    // reports); 'bypass' sends those with no handler to the network without
    // MSW's default console warning.
    await createWorker({ rpcUrls: mockedRpcUrls }).start({
      onUnhandledFrame: 'bypass',
    });
    await installDemoWallet();
  } catch (error) {
    // An error here would stop the apps from rendering; caught, only the pages
    // that call the RPC fail.
    log.error('The mocked RPC or the Demo wallet did not start:', error);
  }
}
