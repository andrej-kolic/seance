import { type SpawnSyncOptions, spawnSync } from 'node:child_process';
import { readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { getPath } from 'sentry';
import { z } from 'zod';

// The part of `sentry-cli info --config-status-json` this file reads.
const configStatusSchema = z.object({
  auth: z.object({ type: z.string().nullable() }),
});

function findSourceMaps(distDir: string) {
  return readdirSync(distDir, { recursive: true, encoding: 'utf8' }).filter(
    (file) => file.endsWith('.map'),
  );
}

// The token check gives up after this, so a stalled Sentry API can't hold up
// a deploy.
const INFO_TIMEOUT_MS = 30_000;
// How long the upload waits for Sentry to process the maps; the CLI's own
// default is 300.
const UPLOAD_WAIT_SECONDS = 120;

// The CLI is a Node script, so it runs with the Node running this one.
// SENTRY_FORCE_ENV_TOKEN makes the CLI use SENTRY_AUTH_TOKEN or a
// .sentryclirc token over a stored `sentry auth login`, which may belong to
// another org.
function runSentry(
  sentryCli: string,
  args: string[],
  options: Pick<SpawnSyncOptions, 'stdio' | 'timeout'>,
) {
  return spawnSync(process.execPath, [sentryCli, ...args], {
    ...options,
    encoding: 'utf8',
    env: {
      ...process.env,
      SENTRY_CLI_NO_TELEMETRY: '1',
      SENTRY_FORCE_ENV_TOKEN: '1',
    },
  });
}

/**
 * Whether the Sentry CLI finds an auth token: in `SENTRY_AUTH_TOKEN` or a
 * `.sentryclirc`.
 * Only the token: `info` doesn't report the org and project a `.sentryclirc`
 * sets, though the upload reads them.
 */
function hasToken(sentryCli: string) {
  const result = runSentry(sentryCli, ['info', '--config-status-json'], {
    stdio: 'pipe',
    timeout: INFO_TIMEOUT_MS,
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(
      `sentry info failed (exit ${result.status}): ${result.stderr}`,
    );
  }
  const { auth } = configStatusSchema.parse(JSON.parse(result.stdout));
  return auth.type !== null;
}

function upload(sentryCli: string, distDir: string) {
  if (!hasToken(sentryCli)) {
    console.warn(
      '⚠ Sentry source map upload skipped: no Sentry auth token found. See docs/template/error-reporting.md.',
    );
    return true;
  }
  // No stdin: on an auth error CLI 4 would otherwise prompt for a login in a
  // terminal and hang the deploy.
  const run = (args: string[]) =>
    runSentry(sentryCli, args, { stdio: ['ignore', 'inherit', 'inherit'] })
      .status === 0;
  // No --release: Sentry matches each map to its file by the debug ID inject
  // writes into both.
  // --wait makes a map Sentry fails to process a failed upload; only CI waits
  // without it.
  return (
    run(['sourcemap', 'inject', distDir]) &&
    run(['sourcemap', 'upload', `--wait=${UPLOAD_WAIT_SECONDS}`, distDir])
  );
}

/**
 * Uploads the build's source maps to Sentry, then deletes every `.map` in
 * `distDir`, so none is published.
 * Without a Sentry auth token (a fork) it skips the upload with a warning and
 * still deletes the maps.
 * Why the Sentry CLI and not the bundler plugins:
 * docs/template/decisions/T0035-source-maps-with-sentry-cli-4.md
 *
 * @param distDir the build output to deploy
 *
 * A failed upload only warns, as Sentry's bundler plugins do, so a Sentry
 * outage can't block a deploy.
 *
 * @returns false if a `.map` is left, so the deploy must stop
 */
export function uploadSourceMaps({
  distDir,
  sentryCli,
}: {
  distDir: string;
  /**
   * Path to the Sentry CLI's Node script; defaults to the one the `sentry`
   * package installed.
   */
  sentryCli?: string;
}) {
  let uploaded = false;
  try {
    uploaded = upload(sentryCli ?? getPath(), distDir);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
  } finally {
    for (const file of findSourceMaps(distDir)) {
      // A map that can't be deleted is reported by the leftover check below.
      try {
        rmSync(join(distDir, file));
      } catch (error) {
        console.error(error instanceof Error ? error.message : error);
      }
    }
  }

  if (!uploaded) {
    console.warn(
      `⚠ Sentry source map upload failed for ${distDir}: this deploy's errors stay minified in Sentry.`,
    );
  }
  const leftover = findSourceMaps(distDir);
  if (leftover.length > 0) {
    console.error(`✖ Source maps left in ${distDir}: ${leftover.join(', ')}.`);
  }
  return leftover.length === 0;
}
