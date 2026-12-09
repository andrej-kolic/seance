import { resolve } from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { readBuildProfile } from '@repo/dev-tools/config/environment';
import {
  IN_APP_MOCK,
  RPC_SUBSCRIPTIONS_URL_MAINNET,
  RPC_URLS,
} from './lib/rpc-urls';
import { resolvePreviewAppTarget } from './lib/resolve-preview-target';

const target = resolvePreviewAppTarget();

// The default is set here, not in the `e2e` script, because `playwright test`
// run directly skips that script:
// it would run both profiles' tests on a single build, one made with the
// developer's `.env.local`.
const profile = readBuildProfile() ?? 'bare';

// If the app has the fake API built in, run only the tests tagged @in-app-mock.
// Otherwise run all the others.
const only = IN_APP_MOCK ? /@in-app-mock/ : /.*/;
const never = IN_APP_MOCK ? [] : [/@in-app-mock/];

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: target.url,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  // One project per build profile (docs/template/build-profiles.md); only the
  // chosen profile's is defined.
  projects: [
    {
      name: 'bare',
      grep: only,
      grepInvert: [...never, /@features/],
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'features',
      grep: only,
      grepInvert: never,
      use: { ...devices['Desktop Chrome'] },
    },
  ].filter(({ name }) => name === profile),
  // Builds the app and starts it. Turbo's `preview` task runs `build` first.
  // Never an already running preview, which may be another profile's build.
  // TARGET_URL means a preview is up.
  webServer: process.env.TARGET_URL
    ? undefined
    : {
        command: 'pnpm preview:app',
        cwd: resolve(import.meta.dirname, '../..'),
        env: {
          BUILD_PROFILE: profile,
          APP_REACT_RPC_URL_DEVNET: RPC_URLS.devnet,
          APP_REACT_RPC_URL_TESTNET: RPC_URLS.testnet,
          // Mainnet too, so no profile's build calls the stage's real
          // addresses (docs/rpc.md#checks-build-with-placeholder-addresses).
          APP_REACT_RPC_URL_MAINNET: RPC_URLS.mainnet,
          APP_REACT_RPC_SUBSCRIPTIONS_URL_MAINNET:
            RPC_SUBSCRIPTIONS_URL_MAINNET,
        },
        url: target.url,
        reuseExistingServer: false,
        timeout: 300_000,
        // Turbo runs the preview in its own process group; Playwright's default
        // SIGKILL would leave it running.
        gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
        stdout: 'pipe',
      },
});
