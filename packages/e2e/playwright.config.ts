import { resolve } from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { PROFILE } from './lib/build-profile';
import { IN_APP_MOCK } from './lib/rpc-urls';
import { resolvePreviewAppTarget } from './lib/resolve-preview-target';

const target = resolvePreviewAppTarget();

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
  ].filter(({ name }) => name === PROFILE),
  // Builds the app and starts it. Turbo's `preview` task runs `build` first.
  // Never an already running preview, which may be another profile's build.
  // TARGET_URL means a preview is up.
  webServer: process.env.TARGET_URL
    ? undefined
    : {
        command: 'pnpm preview:app',
        cwd: resolve(import.meta.dirname, '../..'),
        // The build reads its RPC addresses from web's .env.profile; one set
        // in the shell still reaches it.
        env: { BUILD_PROFILE: PROFILE },
        url: target.url,
        reuseExistingServer: false,
        timeout: 300_000,
        // Turbo runs the preview in its own process group; Playwright's default
        // SIGKILL would leave it running.
        gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
        stdout: 'pipe',
      },
});
