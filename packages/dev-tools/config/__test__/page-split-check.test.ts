import { rmSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { checkPageSplit } from '../page-split-check';
import { createApp } from './build-fixture';

const PAGES = [
  {
    path: '/about',
    source: 'src/pages/about/index.tsx',
    testId: 'about-page',
  },
];

let tempDir: string | undefined;

function check(files: Record<string, string>) {
  const app = createApp({ files });
  tempDir = app.tempDir;
  return checkPageSplit({
    app: 'app-test',
    distDir: app.distDir,
    pages: PAGES,
    pagesFile: 'pages.ts',
  });
}

afterEach(() => {
  if (tempDir) rmSync(tempDir, { recursive: true, force: true });
  tempDir = undefined;
});

describe('checkPageSplit', () => {
  it('passes when the page is only in a file loaded with import()', () => {
    expect(
      check({
        'assets/index.js': 'import("./about.js");',
        'assets/about.js': '{"data-testid":"about-page"}',
      }),
    ).toEqual([]);
  });

  it('finds the data-testid in backticks, as Vite minifies it', () => {
    expect(
      check({
        'assets/index.js': 'import("./about.js");',
        'assets/about.js': '{"data-testid":`about-page`}',
      }),
    ).toEqual([]);
  });

  it('fails when the page is in a file that loads before the app starts', () => {
    expect(
      check({
        'assets/index.js': 'import "./about.js";',
        'assets/about.js': '{"data-testid":"about-page"}',
      }),
    ).toEqual([
      "app-test: /about's component is in assets/about.js, which loads before the app starts: import it only from its .lazy.tsx route file.",
    ]);
  });

  it('fails when no script has the page data-testid', () => {
    expect(check({ 'assets/index.js': 'main' })).toEqual([
      "app-test: no script has 'about-page', the data-testid of /about in src/pages/about/index.tsx: update the page list in pages.ts.",
    ]);
  });

  it('fails when the build folder is missing', () => {
    const app = createApp({ files: {} });
    tempDir = app.tempDir;
    rmSync(app.distDir, { recursive: true });

    expect(
      checkPageSplit({
        app: 'app-test',
        distDir: app.distDir,
        pages: PAGES,
        pagesFile: 'pages.ts',
      }),
    ).toEqual([
      `app-test: no build folder at ${app.distDir}: build the app first.`,
    ]);
  });
});
