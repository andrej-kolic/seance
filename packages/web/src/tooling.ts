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
 * The module that starts the mocked RPC, as web imports it: not a path.
 * `dev-tools-check-env-guards` fails when its file is in a script the page
 * loads before the app starts, since the app must load it through import().
 */
export const mockModule = '@repo/core/mocks/connection';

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
    path: '/nfts',
    source: 'src/pages/nfts/index.tsx',
    testId: 'nfts-page',
  },
  {
    path: '/tokens',
    source: 'src/pages/tokens/index.tsx',
    testId: 'tokens-page',
  },
  {
    path: '/transactions',
    source: 'src/pages/transactions/index.tsx',
    testId: 'transactions-page',
  },
  {
    path: '/docs/architecture',
    source: 'src/pages/docs-architecture/index.tsx',
    testId: 'architecture-page',
  },
  {
    path: '/docs/environments',
    source: 'src/pages/docs-environments/index.tsx',
    testId: 'environments-page',
  },
  {
    path: '/docs/template',
    source: 'src/pages/docs-template/index.tsx',
    testId: 'template-page',
  },
  {
    path: '/settings',
    source: 'src/pages/settings/index.tsx',
    testId: 'settings-page',
  },
] as const;
