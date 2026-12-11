import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import dotenvFlow from 'dotenv-flow';
import util from 'util';
import { z } from 'zod';
import {
  environmentSchema,
  type EnvironmentVariables,
} from '@repo/client-types/env-schema';

const debuglog = util.debuglog('dev-tools');

// Fixed: environmentSchema only knows APP_REACT_* keys.
const PREFIX = 'APP_REACT';

// The builds every check runs on (docs/template/build-profiles.md): no optional
// features, or all of them.
const BUILD_PROFILES = ['bare', 'features'] as const;

type BuildProfile = (typeof BUILD_PROFILES)[number];

/**
 * The profile `BUILD_PROFILE` names, or undefined when it is unset or empty: a
 * build without a profile, such as a deploy build.
 *
 * @throws Error when `BUILD_PROFILE` names no profile
 */
export function readBuildProfile(): BuildProfile | undefined {
  const value = process.env.BUILD_PROFILE;
  if (!value) return undefined;
  const profile = BUILD_PROFILES.find((name) => name === value);
  if (!profile) {
    throw new Error(
      `Unknown BUILD_PROFILE "${value}": use ${BUILD_PROFILES.join(' or ')}.`,
    );
  }
  return profile;
}

/**
 * `BUILD_ENVIRONMENT`, which names the env files a build loads: `staging`
 * loads `.env.staging`.
 *
 * @throws Error saying where to set it when it is unset or empty
 */
export function readBuildEnvironment() {
  const value = process.env.BUILD_ENVIRONMENT;
  if (!value) {
    throw new Error(
      'BUILD_ENVIRONMENT environment variable is not set. ' +
        'If you are running locally, edit .env file and run task from project root. ' +
        'IF on CI/CD, set the variable in your pipeline.',
    );
  }
  return value;
}

/**
 * The env files to load, in order: a later file beats an earlier one
 * (docs/template/env.md).
 * Each file is followed by its `.local` twin, except with a profile: a check
 * must never read a developer's secrets from a .local file.
 */
function envFiles({
  buildEnvironment,
  devServer,
  profile,
}: {
  buildEnvironment: string;
  devServer: boolean;
  profile: BuildProfile | undefined;
}) {
  const files = [
    '.env',
    `.env.${buildEnvironment}`,
    ...(devServer ? ['.env.dev-server'] : []),
    // Every check build's placeholder values, such as a `.test` RPC address
    // that never resolves; after `.env.dev-server`, so a check run on a dev
    // server gets them too.
    ...(profile ? ['.env.profile', `.env.profile.${profile}`] : []),
  ];
  return profile ? files : files.flatMap((file) => [file, `${file}.local`]);
}

// The commit checked out in `dir`, or undefined outside a git checkout (e.g. a
// downloaded zip).
// Read here, not passed in, so local and CI builds get it the same way, as
// Sentry's bundler plugins do.
function readGitCommit(dir: string) {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: dir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return undefined;
  }
}

/**
 * Load variables from .env files and process.env. Meant to be used in bundlers.
 * 1. Load .env files from envDir, a later one beating an earlier one: `.env`,
 *    `.env.<buildEnvironment>`, `.env.dev-server` for the dev server, then
 *    with a profile `.env.profile` and `.env.profile.<profile>`, each if it
 *    exists. Each is followed by its `.local` twin, unless `BUILD_PROFILE` is
 *    set
 * 2. Merge with process.env (process.env has precedence)
 * 3. Filter only variables with PREFIX
 * 4. Enhance with BUILD_ENVIRONMENT, GIT_COMMIT (the commit checked out in
 *    envDir) and customEnvVars
 * 5. Validate against `environmentSchema`
 *
 * @param envDir directory where .env files are located
 * @param buildEnvironment environment name, e.g. 'development', 'production',
 *   'staging'
 * @param devServer true for the dev server, false for a build or a preview of
 *   one
 * @param customEnvVars extra values, e.g. BUNDLER, MODE and PROD
 *
 * @returns validated environment variables to be used in the app
 * @throws Error listing every invalid or unknown variable, or when
 *   `BUILD_PROFILE` names no profile
 */
export function loadEnvironmentVariables({
  envDir,
  buildEnvironment,
  devServer,
  customEnvVars,
}: {
  envDir: string;
  buildEnvironment: string;
  devServer: boolean;
  customEnvVars?: Record<string, string | boolean>;
}) {
  const profile = readBuildProfile();
  // load .env files
  const variables = dotenvFlow.config({
    files: envFiles({ buildEnvironment, devServer, profile }),
    path: envDir,
    debug: false,
  });
  debuglog('loaded variables from .env files:', variables.parsed);

  // filter only variables with PREFIX
  const filteredEnvMap: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(process.env)) {
    // debuglog(`Key: ${key}, Value: ${value}`);
    if (key.startsWith(PREFIX)) {
      filteredEnvMap[key] = value;
    }
  }
  debuglog(
    `filtered variables from process.env (using prefix: ${PREFIX}):`,
    filteredEnvMap,
  );

  debuglog('custom variables:', customEnvVars);

  // enhance with BUILD_ENVIRONMENT, GIT_COMMIT and customEnvVars
  const finalEnvMap = {
    ...filteredEnvMap,
    BUILD_ENVIRONMENT: buildEnvironment,
    GIT_COMMIT: readGitCommit(envDir),
    ...customEnvVars,
  };
  debuglog('final variable map:', finalEnvMap);

  const result = environmentSchema.safeParse(finalEnvMap);
  if (!result.success) {
    throw new Error(
      `Invalid environment variables (env files in ${envDir}, BUILD_ENVIRONMENT=${buildEnvironment}${profile ? `, BUILD_PROFILE=${profile}` : ''}):\n` +
        z.prettifyError(result.error),
    );
  }

  return result.data;
}

/**
 * The `APP_REACT_*` values a build with these settings gets from the env files
 * in `envDir` and from the shell, which wins, as `loadEnvironmentVariables`
 * loads them: `{ APP_REACT_RPC_URL_DEVNET: 'https://rpc.example.test/devnet',
 * ... }` on a profile.
 * Writes nothing to `process.env` and validates nothing: E2E reads the build's
 * RPC addresses with it, and a value written into `process.env` would change
 * Turbo's hash of the build, so the preview would not reuse the checked one
 * (docs/template/decisions/T0040-check-builds-load-env-profile.md).
 *
 * @param envDir directory where .env files are located
 * @param buildEnvironment environment name, e.g. 'staging'
 * @param devServer true for the dev server, false for a build or a preview of
 *   one
 * @param profile the build profile, or undefined for a build without one
 */
export function readEnvFiles({
  envDir,
  buildEnvironment,
  devServer,
  profile,
}: {
  envDir: string;
  buildEnvironment: string;
  devServer: boolean;
  profile: BuildProfile | undefined;
}) {
  const fromFiles = dotenvFlow.parse(
    envFiles({ buildEnvironment, devServer, profile })
      .map((file) => join(envDir, file))
      // parse() throws on a missing file; config() skips it.
      .filter((path) => existsSync(path)),
  );
  return Object.fromEntries(
    Object.entries({ ...fromFiles, ...process.env }).filter(
      (entry): entry is [string, string] =>
        entry[0].startsWith(PREFIX) && entry[1] !== undefined,
    ),
  );
}

/**
 * Bundler `define` entries that replace each `import.meta.env.<KEY>` in the
 * schema with its value at build time.
 * A key without a value becomes `undefined`, so the minifier drops code that an
 * `if` on it guards.
 * Works as Vite `define`, Rspack `DefinePlugin` and esbuild `define`.
 */
export function defineEnvironmentVariables(
  environmentVariables: Readonly<EnvironmentVariables>,
) {
  return Object.fromEntries(
    environmentSchema.keyof().options.map((key) => {
      const value = environmentVariables[key];
      return [
        `import.meta.env.${key}`,
        value === undefined ? 'undefined' : JSON.stringify(value),
      ];
    }),
  );
}
