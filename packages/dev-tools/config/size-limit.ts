import { globSync } from 'node:fs';
import type { SizeLimitConfig } from 'size-limit';

const SENTRY_FILES = 'dist/assets/sentry-*.js';

/**
 * Size limits for a bundler app's production build, shared by all bundler apps.
 * Paths are relative to the app folder; every app writes its build to `dist/`.
 * Sizes are Brotli-compressed, as served to users.
 * Measure a build with RPC addresses, as production ships it: with an
 * APP_REACT_RPC_URL_* set to "mock", MSW's code counts as the app's.
 */
const sizeLimitConfig = [
  {
    name: 'JavaScript',
    path: ['dist/assets/*.js', `!${SENTRY_FILES}`],
    // 182.17 kB with the /nfts page, its spam and image rules and its Zod
    // reply check (web-esbuild with the features profile, the largest); about
    // 15% room, as docs/template/bundle-size.md asks.
    limit: '210 kB',
  },
  {
    name: 'CSS',
    path: 'dist/assets/*.css',
    // 3.68 kB with the Dialog, the wallet features' and the NFT grid's styles
    // (web-esbuild with the features profile, the largest).
    limit: '4.2 kB',
  },
  {
    name: 'Everything downloaded',
    path: [
      'dist/**/*',
      '!dist/**/*.map',
      // Every build copies MSW's service worker from public/, but only a
      // page with the mocked RPC downloads it.
      '!dist/mockServiceWorker.js',
      `!${SENTRY_FILES}`,
    ],
    // 268 kB on web-esbuild with the features profile, the largest.
    limit: '308 kB',
  },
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
