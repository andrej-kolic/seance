import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { uploadSourceMaps } from '../sentry-sourcemaps';

vi.mock('node:child_process', () => ({ spawnSync: vi.fn<typeof spawnSync>() }));
const spawnSyncMock = vi.mocked(spawnSync);

// `info --config-status-json` output, as Sentry CLI 4.3.0 prints it.
const CONFIGURED = {
  config: { org: null, project: null, url: 'https://sentry.io' },
  auth: { type: 'token', successful: false },
  have_dsn: false,
};
const UNCONFIGURED = {
  config: { org: null, project: null, url: 'https://sentry.io' },
  auth: { type: null, successful: false },
  have_dsn: false,
};

let distDir: string;

// Fakes the Sentry CLI process: `info` prints the given status, inject and
// upload exit with the given codes.
function fakeSentryCli({
  status,
  injectExit = 0,
  uploadExit = 0,
}: {
  status: object;
  injectExit?: number;
  uploadExit?: number;
}) {
  spawnSyncMock.mockImplementation(((_node: string, args: string[]) => {
    const [, command, subcommand] = args;
    if (command === 'info') {
      return { status: 0, stdout: JSON.stringify(status), stderr: '' };
    }
    return { status: subcommand === 'inject' ? injectExit : uploadExit };
  }) as unknown as typeof spawnSync);
}

// The arguments each Sentry CLI run got, after the script path:
// [['info', '--config-status-json'], ['sourcemap', 'inject', distDir], ...].
function sentryCommands() {
  return spawnSyncMock.mock.calls.map(([, args]) => args?.slice(1));
}

function upload() {
  return uploadSourceMaps({
    distDir,
    sentryCli: 'sentry.cjs',
  });
}

beforeEach(() => {
  distDir = mkdtempSync(join(tmpdir(), 'dev-tools-sourcemaps-'));
  mkdirSync(join(distDir, 'assets'));
  writeFileSync(join(distDir, 'assets/index.js'), 'code');
  writeFileSync(join(distDir, 'assets/index.js.map'), '{}');
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  spawnSyncMock.mockReset();
  rmSync(distDir, { recursive: true, force: true });
});

describe('uploadSourceMaps', () => {
  it('skips the upload and deletes the maps when no auth token is found', () => {
    fakeSentryCli({ status: UNCONFIGURED });

    expect(upload()).toBe(true);
    expect(sentryCommands()).toEqual([['info', '--config-status-json']]);
    expect(existsSync(join(distDir, 'assets/index.js.map'))).toBe(false);
    expect(existsSync(join(distDir, 'assets/index.js'))).toBe(true);
  });

  it('injects, uploads with --wait=120, and deletes the maps when a token is found, even without org and project', () => {
    fakeSentryCli({ status: CONFIGURED });

    expect(upload()).toBe(true);
    expect(sentryCommands()).toEqual([
      ['info', '--config-status-json'],
      ['sourcemap', 'inject', distDir],
      ['sourcemap', 'upload', '--wait=120', distDir],
    ]);
    expect(existsSync(join(distDir, 'assets/index.js.map'))).toBe(false);
  });

  it('runs inject and upload without stdin, so the CLI cannot prompt for a login', () => {
    fakeSentryCli({ status: CONFIGURED });

    upload();

    const [, ...uploadRuns] = spawnSyncMock.mock.calls;
    for (const [, , options] of uploadRuns) {
      expect(options?.stdio).toEqual(['ignore', 'inherit', 'inherit']);
    }
  });

  it('makes every run prefer the org token over a stored sentry auth login', () => {
    fakeSentryCli({ status: CONFIGURED });

    upload();

    for (const [, , options] of spawnSyncMock.mock.calls) {
      expect(options?.env?.SENTRY_FORCE_ENV_TOKEN).toBe('1');
    }
  });

  it('warns, passes and still deletes the maps when the token check times out', () => {
    spawnSyncMock.mockReturnValue({
      status: null,
      error: new Error('spawnSync node ETIMEDOUT'),
    } as unknown as ReturnType<typeof spawnSync>);

    expect(upload()).toBe(true);
    expect(spawnSyncMock.mock.calls[0]?.[2]?.timeout).toBeGreaterThan(0);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('upload failed'),
    );
    expect(existsSync(join(distDir, 'assets/index.js.map'))).toBe(false);
  });

  it('warns, passes and still deletes the maps when the upload fails', () => {
    fakeSentryCli({ status: CONFIGURED, uploadExit: 1 });

    expect(upload()).toBe(true);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('upload failed'),
    );
    expect(existsSync(join(distDir, 'assets/index.js.map'))).toBe(false);
  });

  it('warns and passes without uploading when inject fails', () => {
    fakeSentryCli({ status: CONFIGURED, injectExit: 1 });

    expect(upload()).toBe(true);
    expect(sentryCommands()).not.toContainEqual(
      expect.arrayContaining(['upload']),
    );
  });

  it('warns, passes and still deletes the maps when the Sentry CLI fails to run', () => {
    spawnSyncMock.mockReturnValue({
      status: 1,
      stderr: 'Cannot find module',
    } as unknown as ReturnType<typeof spawnSync>);

    expect(upload()).toBe(true);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('upload failed'),
    );
    expect(existsSync(join(distDir, 'assets/index.js.map'))).toBe(false);
  });

  it('fails when a map is left after the delete', () => {
    fakeSentryCli({ status: UNCONFIGURED });
    // A directory named like a map can't be removed by rmSync without
    // recursive, so it is left.
    mkdirSync(join(distDir, 'assets/left.map'));

    expect(upload()).toBe(false);
  });
});
