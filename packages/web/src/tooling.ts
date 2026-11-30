// What the bundler apps and their build checks need to know about web, so
// @repo/dev-tools never names it: the apps import this and pass it on.
// Plain data, no imports: every path is relative to web's package folder, and
// the code that reads a file turns it into a full path. Why:
// docs/template/decisions/0025-package-dependency-rules.md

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
    source: 'src/routes/index.lazy.tsx',
    testId: 'home-page',
  },
  // demo: the todos feature
  {
    path: '/todos',
    source: 'src/features/todos/TodosPage.tsx',
    testId: 'todos-page',
  },
  // demo: the showcase feature
  {
    path: '/showcase',
    source: 'src/features/showcase/ShowcasePage.tsx',
    testId: 'showcase-page',
  },
  // demo: the showcase feature
  {
    path: '/showcase/asset-imports',
    source: 'src/features/showcase/ResourceCards/index.tsx',
    testId: 'resource-cards',
  },
  // demo: the showcase feature
  {
    path: '/showcase/errors',
    source: 'src/features/showcase/ErrorDemos/index.tsx',
    testId: 'error-demos',
  },
  // demo: the showcase feature
  {
    path: '/showcase/scroller',
    source: 'src/features/showcase/Scroller/index.tsx',
    testId: 'scroller',
  },
  {
    path: '/settings',
    source: 'src/routes/settings.lazy.tsx',
    testId: 'settings-page',
  },
  {
    path: '/about',
    source: 'src/routes/about.lazy.tsx',
    testId: 'about-page',
  },
] as const;
