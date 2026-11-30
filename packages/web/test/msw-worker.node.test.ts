import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import mswPackage from 'msw/package.json' with { type: 'json' };

describe('public/mockServiceWorker.js', () => {
  it('matches the installed msw version, or run pnpm --filter @repo/web msw:init', () => {
    const worker = readFileSync(
      new URL('../public/mockServiceWorker.js', import.meta.url),
      'utf8',
    );
    const workerVersion = /const PACKAGE_VERSION = '([^']+)'/.exec(worker)?.[1];

    expect(workerVersion).toBe(mswPackage.version);
  });
});
