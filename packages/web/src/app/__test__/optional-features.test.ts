import type { ErrorInfo } from 'react';
import type { LogRecord } from '@repo/commons';
import * as Sentry from '@sentry/react';
import type { MockUrls } from '@repo/core/mocks/handlers';

const reportError = vi.fn<(error: unknown, errorInfo: ErrorInfo) => void>();

// The SDK sends events over the network; replace it at that boundary.
vi.mock('@sentry/react', () => ({
  init: vi.fn<typeof Sentry.init>(),
  tanstackRouterBrowserTracingIntegration: vi.fn<() => { name: string }>(
    () => ({ name: 'BrowserTracing' }),
  ),
  reactErrorHandler: vi.fn<() => typeof reportError>(() => reportError),
}));

const DSN = 'https://public@example.ingest.sentry.io/1';

// Call after vi.resetModules: the module under test then gets a new copy of
// @repo/commons, and this configures that copy, not the one loaded before.
async function captureLogs(): Promise<LogRecord[]> {
  const records: LogRecord[] = [];
  const { configureLogging } = await import('@repo/commons');
  configureLogging({ appenders: [(record) => records.push(record)] });
  return records;
}

async function loadRootOptions() {
  vi.resetModules();
  const records = await captureLogs();
  const { rootOptions } = await import('../optional-features');
  return { rootOptions, records };
}

describe('rootOptions', () => {
  beforeEach(() => vi.clearAllMocks());

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.doUnmock('../../error-reporting/sentry');
  });

  it('hasNoHandlers_whenDsnIsUnset', async () => {
    vi.stubEnv('PROD', true);
    vi.stubEnv('APP_REACT_SENTRY_DSN', undefined);

    expect((await loadRootOptions()).rootOptions).toEqual({});
    expect(Sentry.init).not.toHaveBeenCalled();
  });

  it('hasNoHandlers_inDevServer', async () => {
    vi.stubEnv('PROD', false);
    vi.stubEnv('APP_REACT_SENTRY_DSN', DSN);

    expect((await loadRootOptions()).rootOptions).toEqual({});
    expect(Sentry.init).not.toHaveBeenCalled();
  });

  it('startsSentryWithTracingAtTheSampleRate_whenProdAndDsnSet', async () => {
    vi.stubEnv('PROD', true);
    vi.stubEnv('APP_REACT_SENTRY_DSN', DSN);
    vi.stubEnv('BUILD_ENVIRONMENT', 'staging');
    vi.stubEnv('APP_REACT_VERSION', '1.2.3');
    vi.stubEnv('GIT_COMMIT', 'abc1234def5678abc1234def5678abc1234def56');
    // Vitest keeps stubbed values as strings; the bundlers insert the number.
    vi.stubEnv('APP_REACT_SENTRY_TRACES_SAMPLE_RATE', '0.25');

    await loadRootOptions();
    await vi.dynamicImportSettled();

    expect(Sentry.init).toHaveBeenCalledWith({
      dsn: DSN,
      environment: 'staging',
      release: 'seance@1.2.3+abc1234',
      integrations: [{ name: 'BrowserTracing' }],
      tracesSampleRate: '0.25',
      dataCollection: { userInfo: false },
    });
  });

  it('sendsNoUserInfo_whenProdAndDsnSet', async () => {
    vi.stubEnv('PROD', true);
    vi.stubEnv('APP_REACT_SENTRY_DSN', DSN);

    await loadRootOptions();
    await vi.dynamicImportSettled();

    expect(Sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({ dataCollection: { userInfo: false } }),
    );
  });

  it('tracesPageViewsThroughTheAppRouter_whenProdAndDsnSet', async () => {
    vi.stubEnv('PROD', true);
    vi.stubEnv('APP_REACT_SENTRY_DSN', DSN);

    await loadRootOptions();
    await vi.dynamicImportSettled();
    // the router that loadRootOptions just loaded, after resetModules
    const { router } = await import('../router');

    expect(Sentry.tanstackRouterBrowserTracingIntegration).toHaveBeenCalledWith(
      router,
    );
  });

  it.each(['onCaughtError', 'onUncaughtError', 'onRecoverableError'] as const)(
    'reportsAndLogsError_from%s_whenProdAndDsnSet',
    async (handler) => {
      vi.stubEnv('PROD', true);
      vi.stubEnv('APP_REACT_SENTRY_DSN', DSN);
      const error = new Error('render failed');
      const errorInfo = { componentStack: '\n    at Broken' };

      const { rootOptions, records } = await loadRootOptions();
      rootOptions[handler]?.(error, errorInfo);
      await vi.dynamicImportSettled();

      expect(records).toContainEqual({
        level: 'error',
        name: 'web:error-reporting',
        args: [error],
      });
      expect(reportError).toHaveBeenCalledWith(error, errorInfo);
    },
  );

  // Vitest fails the run on an unhandled rejection, so passing means the
  // failure was absorbed.
  it('logsErrorWithoutReporting_whenSentryFileFailsToLoad', async () => {
    vi.stubEnv('PROD', true);
    vi.stubEnv('APP_REACT_SENTRY_DSN', DSN);
    vi.doMock('../../error-reporting/sentry', () => {
      throw new Error('Failed to fetch dynamically imported module');
    });
    const error = new Error('render failed');

    const { rootOptions, records } = await loadRootOptions();
    rootOptions.onUncaughtError?.(error, { componentStack: '' });
    await vi.dynamicImportSettled();

    expect(records).toContainEqual({
      level: 'error',
      name: 'web:error-reporting',
      args: [error],
    });
    expect(reportError).not.toHaveBeenCalled();
  });
});

describe('mocked API', () => {
  const start = vi.fn<() => Promise<undefined>>(() =>
    Promise.resolve(undefined),
  );
  const createWorker = vi.fn<(urls: MockUrls) => { start: typeof start }>(
    () => ({ start }),
  );

  async function loadOptionalFeatures() {
    vi.resetModules();
    const records = await captureLogs();
    // The service worker needs a real browser; replace MSW's browser setup at
    // that boundary.
    vi.doMock('@repo/core/mocks/browser', () => ({ createWorker }));
    const { rootOptions } = await import('../optional-features');
    return { rootOptions, records };
  }

  beforeEach(() => vi.clearAllMocks());

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.doUnmock('@repo/core/mocks/browser');
  });

  it('startsTheWorkerAtEachNetworksApiPath_whenBothNetworksAreMock', async () => {
    vi.stubEnv('APP_REACT_RPC_URL_DEVNET', 'mock');
    vi.stubEnv('APP_REACT_RPC_URL_TESTNET', 'mock');

    await loadOptionalFeatures();

    expect(createWorker).toHaveBeenCalledExactlyOnceWith({
      rpcUrls: {
        devnet: `${location.origin}/api/devnet`,
        testnet: `${location.origin}/api/testnet`,
      },
    });
    expect(start).toHaveBeenCalledExactlyOnceWith({
      onUnhandledFrame: 'bypass',
    });
  });

  it('finishesLoadingAndLogsTheError_whenTheWorkerFailsToStart', async () => {
    vi.stubEnv('APP_REACT_RPC_URL_DEVNET', 'mock');
    const error = new Error('no service worker');
    start.mockRejectedValueOnce(error);

    const { rootOptions, records } = await loadOptionalFeatures();

    expect(rootOptions).toBeDefined();
    expect(records).toContainEqual({
      level: 'error',
      name: 'web:app:optional-features',
      args: ['The mocked RPC or the Demo wallet did not start:', error],
    });
  });

  it('finishesLoadingOnlyOnceTheWorkerAnswers_whenDevnetIsMock', async () => {
    vi.stubEnv('APP_REACT_RPC_URL_DEVNET', 'mock');
    let workerStarted: () => void = () => {};
    start.mockReturnValueOnce(
      new Promise((resolve) => {
        workerStarted = () => resolve(undefined);
      }),
    );
    let loaded = false;

    const loading = loadOptionalFeatures().then(() => {
      loaded = true;
    });
    await vi.waitFor(() => expect(start).toHaveBeenCalled());
    expect(loaded).toBe(false);

    workerStarted();
    await loading;
    expect(loaded).toBe(true);
  });

  it('mocksOnlyTheMockNetwork_whenTheOtherIsAUrl', async () => {
    vi.stubEnv('APP_REACT_RPC_URL_DEVNET', 'https://rpc.example.com/devnet');
    vi.stubEnv('APP_REACT_RPC_URL_TESTNET', 'mock');

    await loadOptionalFeatures();

    expect(createWorker).toHaveBeenCalledExactlyOnceWith({
      rpcUrls: { testnet: `${location.origin}/api/testnet` },
    });
  });

  // What a wallet passes in its `wallet-standard:register-wallet` event: a
  // callback that gives the wallet to the page's registry.
  type RegisterWallet = (registry: {
    register: (wallet: AnnouncedWallet) => () => void;
  }) => void;

  interface AnnouncedWallet {
    name: string;
    chains: readonly string[];
  }

  function isRegisterWallet(detail: unknown): detail is RegisterWallet {
    return typeof detail === 'function';
  }

  // Records the name and networks of each wallet the page announces, as the
  // page's wallet registry would see them.
  function listenForWallets(): AnnouncedWallet[] {
    const wallets: AnnouncedWallet[] = [];
    const onRegister = (event: Event) => {
      if (!('detail' in event) || !isRegisterWallet(event.detail)) return;
      event.detail({
        register: ({ name, chains }) => {
          wallets.push({ name, chains });
          return () => {};
        },
      });
    };
    globalThis.addEventListener('wallet-standard:register-wallet', onRegister);
    onTestFinished(() =>
      globalThis.removeEventListener(
        'wallet-standard:register-wallet',
        onRegister,
      ),
    );
    return wallets;
  }

  it('listsTheDemoWalletOnBothNetworks_whenBothAreMock', async () => {
    vi.stubEnv('APP_REACT_RPC_URL_DEVNET', 'mock');
    vi.stubEnv('APP_REACT_RPC_URL_TESTNET', 'mock');
    const wallets = listenForWallets();

    await loadOptionalFeatures();

    expect(wallets).toEqual([
      { name: 'Demo wallet', chains: ['solana:devnet', 'solana:testnet'] },
    ]);
  });

  it('listsTheDemoWalletOnlyOnTheMockNetwork_whenTheOtherHasARealRpc', async () => {
    vi.stubEnv('APP_REACT_RPC_URL_DEVNET', 'mock');
    vi.stubEnv('APP_REACT_RPC_URL_TESTNET', 'https://rpc.example.com/testnet');
    vi.stubEnv('APP_REACT_RPC_URL_MAINNET', 'https://rpc.example.com/mainnet');
    const wallets = listenForWallets();

    await loadOptionalFeatures();

    expect(wallets).toEqual([
      { name: 'Demo wallet', chains: ['solana:devnet'] },
    ]);
  });

  it('startsNoWorker_whenNoNetworkIsMock', async () => {
    await loadOptionalFeatures();

    expect(createWorker).not.toHaveBeenCalled();
  });
});
