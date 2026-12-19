import { globSync } from 'node:fs';
import type { SizeLimitConfig } from 'size-limit';

const SENTRY_FILES = 'dist/assets/sentry-*.js';

/**
 * Size limits for a bundler app's production build, shared by all bundler apps.
 * Paths are relative to the app folder; every app writes its build to `dist/`.
 * Sizes are Brotli-compressed, as served to users.
 * Measure a build with RPC addresses, as production ships it: with an
 * APP_REACT_RPC_URL_* set to "mock", the mocked RPC's code counts as the
 * app's.
 */
const sizeLimitConfig = [
  {
    name: 'JavaScript',
    path: ['dist/assets/*.js', `!${SENTRY_FILES}`],
    // 255.69 kB with the shadcn/ui components, on Base UI, whose popover is
    // 30 kB of it (web-esbuild with the features profile, the largest);
    // about 15% room, as docs/template/bundle-size.md asks.
    limit: '294 kB',
  },
  {
    name: 'CSS',
    path: 'dist/assets/*.css',
    // 10.89 kB with Tailwind, the theme and the /architecture page's grid
    // (web-esbuild with the features profile, the largest); about 15% room, as
    // docs/template/bundle-size.md asks.
    limit: '12.5 kB',
  },
  {
    name: 'Everything downloaded',
    path: [
      'dist/**/*',
      '!dist/**/*.map',
      // Every build has one Roboto file per alphabet, but a browser downloads
      // only those a page's text uses: for English, just the Latin one.
      '!dist/assets/roboto-{cyrillic,greek,latin-ext,math,symbols,vietnamese}*.woff2',
      `!${SENTRY_FILES}`,
    ],
    // 320.44 kB with the Roboto font and the /tokens page, on web-esbuild with
    // the features profile, the largest; about 15% room, as
    // docs/template/bundle-size.md asks.
    limit: '368 kB',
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
