import { globSync } from 'node:fs';
import type { SizeLimitConfig } from 'size-limit';

const SENTRY_FILES = 'dist/assets/sentry-*.js';
// The mocked RPC: MSW's code and its service worker, which builds with a
// network's APP_REACT_RPC_URL_* set to "mock" load before the first render.
const MSW_CODE = 'dist/assets/msw-browser-*.js';
const MSW_FILES = [MSW_CODE, 'dist/mockServiceWorker.js'];

/**
 * Size limits for a bundler app's production build, shared by all bundler apps.
 * Paths are relative to the app folder; every app writes its build to `dist/`.
 * Sizes are Brotli-compressed, as served to users.
 */
const sizeLimitConfig = [
  {
    name: 'JavaScript',
    path: ['dist/assets/*.js', `!${SENTRY_FILES}`, `!${MSW_CODE}`],
    // 155 kB with the wallet page's @solana/kit and kit-plugin-wallet code,
    // which only /wallet loads (web-esbuild, the largest).
    limit: '178 kB',
  },
  {
    name: 'CSS',
    path: 'dist/assets/*.css',
    limit: '3 kB',
  },
  {
    name: 'Everything downloaded',
    path: [
      'dist/**/*',
      '!dist/**/*.map',
      `!${SENTRY_FILES}`,
      ...MSW_FILES.map((file) => `!${file}`),
    ],
    // 268 kB on web-esbuild with the features profile, the largest.
    limit: '308 kB',
  },
  // Only builds with an RPC address set to "mock" have the MSW file. Under
  // another name it would count in JavaScript above, and fail that check.
  ...(globSync(MSW_CODE).length > 0
    ? [{ name: 'Mocked RPC (MSW)', path: MSW_FILES, limit: '100 kB' }]
    : []),
  // Only builds with APP_REACT_SENTRY_DSN have the file; size-limit fails a
  // check that finds none.
  // A features build always has a DSN (docs/template/build-profiles.md), so
  // there a missing file fails the check.
  ...(process.env.BUILD_PROFILE === 'features' ||
  globSync(SENTRY_FILES).length > 0
    ? [{ name: 'Sentry', path: SENTRY_FILES, limit: '57 kB' }]
    : []),
] satisfies SizeLimitConfig;

export default sizeLimitConfig;
