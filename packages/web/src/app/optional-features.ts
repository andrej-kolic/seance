import { getLogger } from '@repo/commons';
import type { RootOptions } from 'react-dom/client';
import type { FakeWalletKey } from '@repo/core/mocks/fake-wallet';
import { mockedRpcUrls } from '../config/rpc';
import { errorReportingHandlers } from '../error-reporting';

const log = getLogger('web:app:optional-features');

const DEMO_WALLET_KEY = 'demo-wallet-key';

/**
 * Lists the "Demo wallet" next to Phantom, so a build that mocks the RPC works
 * without the extension. Its key is kept in `localStorage`: with a new key on
 * each load, the saved wallet would come back with another address and fail
 * to reconnect.
 */
async function installDemoWallet() {
  const { createFakeWalletKey, FAKE_WALLET_NAME, installFakeWallet } =
    await import('@repo/core/mocks/fake-wallet');
  const saved = readSavedKey();
  const key = saved ?? (await createFakeWalletKey());
  if (!saved) localStorage.setItem(DEMO_WALLET_KEY, JSON.stringify(key));
  installFakeWallet({ key, name: FAKE_WALLET_NAME });
}

// A key edited by hand, or saved by an older build, is dropped for a new one.
function readSavedKey(): FakeWalletKey | null {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(DEMO_WALLET_KEY) ?? 'null',
    );
    if (
      typeof value === 'object' &&
      value !== null &&
      'address' in value &&
      typeof value.address === 'string' &&
      'publicKey' in value &&
      isNumberArray(value.publicKey) &&
      'secretKey' in value &&
      isNumberArray(value.secretKey)
    ) {
      return {
        address: value.address,
        publicKey: value.publicKey,
        secretKey: value.secretKey,
      };
    }
  } catch {
    // Not JSON: fall through to a new key.
  }
  return null;
}

function isNumberArray(value: unknown): value is number[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === 'number')
  );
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
    log.error('The mocked RPC did not start:', error);
  }
}
