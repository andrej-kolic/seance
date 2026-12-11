import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SCRIPT = join(import.meta.dirname, '..', 'deploy-netlify.sh');

const ROOT_HINT =
  "set in the root .env and run pnpm deploy:netlify from the repo root, or in the workflow's inputs and repository variables for GitHub.";
const NETLIFY_HINT =
  'set in infra/netlify/.env, or in the repository secrets for GitHub (see infra/netlify/README.md).';

// Runs the script with only PATH and the given variables, so a variable set
// on the machine running the tests can't hide a missing one. The script runs
// as a file, so its #!/bin/bash line picks the bash a deploy uses (3.2 on
// macOS), not the first bash on PATH.
function runWith(env: Readonly<Record<string, string>>) {
  return spawnSync(SCRIPT, [], {
    env: { PATH: process.env.PATH, ...env },
    encoding: 'utf8',
  });
}

describe('deploy-netlify.sh', () => {
  it('names every missing variable and where to set it, then exits 1', () => {
    const result = runWith({});

    expect(result.status).toBe(1);
    expect(result.stderr).toBe(
      [
        `Missing BUNDLER, BUILD_ENVIRONMENT: ${ROOT_HINT}`,
        `Missing NETLIFY_SITE_ID, NETLIFY_AUTH_TOKEN: ${NETLIFY_HINT}`,
        'Exiting.',
        '',
      ].join('\n'),
    );
  });

  it('names only the variables that are missing', () => {
    const result = runWith({
      BUNDLER: 'web-vite',
      BUILD_ENVIRONMENT: 'staging',
      NETLIFY_SITE_ID: 'site-1',
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toBe(
      `Missing NETLIFY_AUTH_TOKEN: ${NETLIFY_HINT}\nExiting.\n`,
    );
  });

  it('counts a variable set to an empty string as missing', () => {
    const result = runWith({
      BUNDLER: '',
      BUILD_ENVIRONMENT: 'staging',
      NETLIFY_SITE_ID: 'site-1',
      NETLIFY_AUTH_TOKEN: 'token-1',
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toBe(`Missing BUNDLER: ${ROOT_HINT}\nExiting.\n`);
  });

  it('goes past the check when every variable is set', () => {
    // An app with no build folder makes the next step, copying _headers into
    // it, stop the script before anything reaches Sentry or Netlify.
    const result = runWith({
      BUNDLER: 'no-such-app',
      BUILD_ENVIRONMENT: 'staging',
      NETLIFY_SITE_ID: 'site-1',
      NETLIFY_AUTH_TOKEN: 'token-1',
    });

    expect(result.stderr).not.toContain('Missing');
    expect(result.stderr).toContain('apps/no-such-app/dist/_headers');
  });
});
