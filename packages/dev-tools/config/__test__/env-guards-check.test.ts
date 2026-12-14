import { rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { checkEnvGuards } from '../env-guards-check';
import { createApp } from './build-fixture';

const GUARDED =
  "console.debug('env-guard:prod');console.debug('env-guard:on');";
const DSN = 'https://0123456789abcdef0123456789abcdef@o1.ingest.sentry.io/42';
const GUARD_SOURCE = [
  '/* oxlint-disable no-console */',
  "if (import.meta.env.PROD) console.debug('env-guard:prod');",
  "if (import.meta.env.APP_REACT_GUARD_ON) console.debug('env-guard:on');",
  "if (import.meta.env.APP_REACT_GUARD_OFF) console.debug('env-guard:off');",
].join('\n');

// A source map that lists `sources`, as every build writes next to a script.
function sourceMap(...sources: string[]) {
  return JSON.stringify({ version: 3, sources, mappings: '' });
}

// The mock's entry file, as the scripts' maps in dist/assets reach it.
const MOCK_SOURCE = '../../../core/src/mocks/msw-browser.ts';

// The guard file, as the entry script's map reaches it.
const GUARD_MAP_SOURCE = '../../../env-guards.ts';

let tempDir: string | undefined;

function check(
  files: Record<string, string>,
  {
    isFeaturesBuild = false,
    guardSource = GUARD_SOURCE,
    hasMaps = true,
  }: {
    isFeaturesBuild?: boolean;
    guardSource?: string;
    hasMaps?: boolean;
  } = {},
) {
  const app = createApp({
    files: hasMaps
      ? { 'assets/index.js.map': sourceMap(GUARD_MAP_SOURCE), ...files }
      : files,
  });
  tempDir = app.tempDir;
  const guardSourcePath = join(app.tempDir, 'env-guards.ts');
  writeFileSync(guardSourcePath, guardSource);
  return checkEnvGuards({
    appDir: dirname(app.distDir),
    distDir: app.distDir,
    isFeaturesBuild,
    guardSourcePath,
    mockSourcePath: join(app.tempDir, 'core/src/mocks/msw-browser.ts'),
  });
}

afterEach(() => {
  if (tempDir) rmSync(tempDir, { recursive: true, force: true });
  tempDir = undefined;
});

describe('checkEnvGuards', () => {
  it('passes a build that keeps the set guards and has no Sentry', () => {
    expect(check({ 'assets/index.js': GUARDED })).toEqual([]);
  });

  it('fails when the guard file no longer has a guard line', () => {
    const errors = check(
      { 'assets/index.js': GUARDED },
      {
        guardSource: [
          "if (import.meta.env.PROD) console.debug('env-guard:prod');",
          "// if (import.meta.env.APP_REACT_GUARD_ON) console.debug('env-guard:on');",
          "if (import.meta.env.APP_REACT_GUARD_OFF) console.debug('env-guard:off');",
        ].join('\n'),
      },
    );

    expect(errors).toEqual([
      `${join(tempDir ?? '', 'env-guards.ts')} no longer has: if (import.meta.env.APP_REACT_GUARD_ON) console.debug('env-guard:on');`,
    ]);
  });

  it('fails when the build folder is missing', () => {
    const app = createApp({ files: {} });
    tempDir = app.tempDir;
    rmSync(app.distDir, { recursive: true });
    const guardSourcePath = join(app.tempDir, 'env-guards.ts');
    writeFileSync(guardSourcePath, GUARD_SOURCE);

    expect(
      checkEnvGuards({
        appDir: dirname(app.distDir),
        distDir: app.distDir,
        isFeaturesBuild: false,
        guardSourcePath,
        mockSourcePath: join(app.tempDir, 'mock.ts'),
      }),
    ).toEqual([
      `app-test: no build folder at ${app.distDir}: build the app first.`,
    ]);
  });

  it('fails when code behind PROD or a set value was dropped', () => {
    const errors = check({ 'assets/index.js': 'nothing' });

    expect(errors).toEqual([
      expect.stringContaining("'env-guard:prod' is missing"),
      expect.stringContaining("'env-guard:on' is missing"),
    ]);
  });

  it('fails when code behind an unset value ships', () => {
    const errors = check({
      'assets/index.js': `${GUARDED}console.debug('env-guard:off');`,
    });

    expect(errors).toEqual([
      expect.stringContaining("'env-guard:off' still ships"),
    ]);
  });

  it('fails when a script links its source map, and names the file', () => {
    const errors = check({
      'assets/index.js': `${GUARDED}\n//# sourceMappingURL=index.js.map`,
    });

    expect(errors).toEqual([
      'app-test: assets/index.js link a source map (sourceMappingURL): build hidden source maps instead. See docs/template/error-reporting.md.',
    ]);
  });

  it('fails when Sentry ships without a DSN', () => {
    const errors = check({
      'assets/index.js': `${GUARDED}import("./sentry.js");`,
      'assets/sentry.js': 'globalThis.__SENTRY__={};',
    });

    expect(errors).toEqual([
      expect.stringContaining(
        "Sentry's code ships in a build without APP_REACT_SENTRY_DSN (assets/sentry.js)",
      ),
    ]);
  });

  it('fails when Sentry loads before the app starts', () => {
    const errors = check({
      'assets/index.js': `${GUARDED}import "./sentry.js";`,
      'assets/sentry.js': `globalThis.__SENTRY__={dsn:"${DSN}"};`,
    });

    expect(errors).toEqual([
      expect.stringContaining(
        "Sentry's code is in assets/sentry.js, which loads before the app starts",
      ),
    ]);
  });

  it('fails when a static import loads the mock, and names the script', () => {
    const errors = check({
      'assets/index.js': `${GUARDED}import "./msw-browser.js";`,
      'assets/msw-browser.js': 'mock();',
      'assets/msw-browser.js.map': sourceMap(MOCK_SOURCE),
    });

    expect(errors).toEqual([
      expect.stringMatching(
        /the mock \(.*msw-browser\.ts\) is in assets\/msw-browser\.js, which the page loads without import\(\)/,
      ),
    ]);
  });

  it("fails when the mock is in the entry script, by rspack's webpack:// path", () => {
    const errors = check({
      'assets/index.js': GUARDED,
      'assets/index.js.map': sourceMap(
        'webpack://app-test/../env-guards.ts',
        'webpack://app-test/../core/src/mocks/msw-browser.ts',
      ),
    });

    expect(errors).toEqual([
      expect.stringContaining('is in assets/index.js, which the page loads'),
    ]);
  });

  it("fails when the mock is in the entry script, by rspack's path for a scoped app name", () => {
    const errors = check({
      'assets/index.js': GUARDED,
      'assets/index.js.map': sourceMap(
        'webpack://@acme/app-test/../env-guards.ts',
        'webpack://@acme/app-test/../core/src/mocks/msw-browser.ts',
      ),
    });

    expect(errors).toEqual([
      expect.stringContaining('is in assets/index.js, which the page loads'),
    ]);
  });

  it('passes a build that loads the mock through import()', () => {
    const errors = check({
      'assets/index.js': `${GUARDED}import("./msw-browser.js");`,
      'assets/msw-browser.js': 'mock();',
      'assets/msw-browser.js.map': sourceMap(MOCK_SOURCE),
    });

    expect(errors).toEqual([]);
  });

  it('passes an eager script without a map, as Vite writes for tiny ones', () => {
    const errors = check({
      'assets/index.js': `${GUARDED}import "./tiny.js";`,
      'assets/tiny.js': 'export const a = 1;',
    });

    expect(errors).toEqual([]);
  });

  it("fails when no map lists the guard file, so the maps' paths can't be matched", () => {
    const errors = check({
      'assets/index.js': GUARDED,
      'assets/index.js.map': sourceMap('unknown://app/env-guards.ts'),
    });

    expect(errors).toEqual([expect.stringContaining('no source map lists')]);
  });

  it('fails when the build has no source maps', () => {
    const errors = check({ 'assets/index.js': GUARDED }, { hasMaps: false });

    expect(errors).toEqual([
      expect.stringContaining('no script has a source map'),
    ]);
  });

  it('fails a features build without Sentry', () => {
    const errors = check(
      { 'assets/index.js': GUARDED },
      { isFeaturesBuild: true },
    );

    expect(errors).toEqual([
      expect.stringContaining(
        "Sentry's code is missing from a BUILD_PROFILE=features build",
      ),
    ]);
  });

  it('passes a features build that loads Sentry with a DSN after the app', () => {
    const errors = check(
      {
        'assets/index.js': `${GUARDED}import("./sentry.js");`,
        'assets/sentry.js': `globalThis.__SENTRY__={dsn:"${DSN}"};`,
      },
      { isFeaturesBuild: true },
    );

    expect(errors).toEqual([]);
  });
});
