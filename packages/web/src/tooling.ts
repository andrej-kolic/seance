// What the bundler apps and their build checks need to know about web, so
// @repo/dev-tools never names it: the apps import this and pass it on.
// Plain data, no imports: every path is relative to web's package folder, and
// the code that reads a file turns it into a full path.
// docs/template/decisions/T0025-package-dependency-rules.md

/** The folder that holds web's .env files. */
export const envDir = '.';

/** The files every bundler copies into the build unchanged. */
export const publicDir = 'public';

/**
 * The file whose guard lines `dev-tools-check-env-guards` must find, so that a
 * build which drops or keeps them proves the env guards work.
 */
export const envGuardsFile = 'src/app/env-guards.ts';

/**
 * Each page's data-testid, which only that page renders, and the file that
 * renders it: `dev-tools-check-page-split` finds each page in the build by it.
 */
export const pages = [
  {
    path: '/',
    source: 'src/pages/home/index.tsx',
    testId: 'home-page',
  },
  {
    path: '/wallet',
    source: 'src/pages/wallet/index.tsx',
    testId: 'wallet-page',
  },
  {
    path: '/nfts',
    source: 'src/pages/nfts/index.tsx',
    testId: 'nfts-page',
  },
  {
    path: '/settings',
    source: 'src/pages/settings/index.tsx',
    testId: 'settings-page',
  },
  {
    path: '/about',
    source: 'src/pages/about/index.tsx',
    testId: 'about-page',
  },
] as const;
