/**
 * The check behind `dev-tools-check-env-guards`: a bundler app's build output
 * against the env guard lines in the app's guard file, the Sentry and mocked
 * RPC guards, and the rule that no script links a source map
 * (docs/template/error-reporting.md).
 */
import { existsSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import {
  readBuildScripts,
  readEagerFiles,
  readSourceFiles,
} from './build-output';

const PROD_TEXT = 'env-guard:prod';
const ON_TEXT = 'env-guard:on';
const OFF_TEXT = 'env-guard:off';

// The global every Sentry SDK sets up, and a DSN: https://<32-hex public key>@<host>/<project id>.
const SENTRY_TEXT = '__SENTRY__';
const DSN_PATTERN = /https?:\/\/[0-9a-f]{32}@[^\s"'`]+\/\d+/;

// The comment that tells the browser where a script's source map is.
const SOURCE_MAP_COMMENT = /^\/\/[#@] sourceMappingURL=/m;

// The lines the guard file must have, so a build that drops or keeps them
// proves the guards work.
const GUARD_LINES = [
  `if (import.meta.env.PROD) console.debug('${PROD_TEXT}');`,
  `if (import.meta.env.APP_REACT_GUARD_ON) console.debug('${ON_TEXT}');`,
  `if (import.meta.env.APP_REACT_GUARD_OFF) console.debug('${OFF_TEXT}');`,
];

/**
 * Checks the build in `distDir`: code behind PROD (true in every build)
 * and APP_REACT_GUARD_ON (set) must ship, code behind APP_REACT_GUARD_OFF
 * (unset) must be gone. Sentry's code ships only with APP_REACT_SENTRY_DSN set,
 * must ship on a features build (docs/template/build-profiles.md), and never
 * loads before the app starts. The mock's entry file (`mockSourcePath`) is in
 * no script's source map that the page loads before the app starts, so the
 * app loads it through import(); this needs the build's hidden source maps,
 * and a map must list the guard file, or the check can't match any path.
 * No script may link a source map.
 *
 * Also fails when the guard file no longer has all of `GUARD_LINES`, or when
 * there is no build folder, since the build check would then prove nothing.
 *
 * @returns one message per failure; empty when the build passes
 */
export function checkEnvGuards({
  appDir,
  distDir,
  isFeaturesBuild,
  guardSourcePath,
  mockSourcePath,
}: {
  /** The app's folder: its name starts each message. */
  appDir: string;
  /** The app's build output folder. */
  distDir: string;
  isFeaturesBuild: boolean;
  /** The file in the app's source that holds `GUARD_LINES`. */
  guardSourcePath: string;
  /** The mock's entry file: `/repo/packages/core/src/mocks/connection.ts`. */
  mockSourcePath: string;
}) {
  const app = basename(appDir);
  // Whole lines only: a commented-out guard line must not count.
  const sourceLines = new Set(
    readFileSync(guardSourcePath, 'utf8')
      .split('\n')
      .map((line) => line.trim()),
  );
  const missingLines = GUARD_LINES.filter(
    (guardLine) => !sourceLines.has(guardLine),
  );
  if (missingLines.length > 0) {
    return missingLines.map(
      (guardLine) => `${guardSourcePath} no longer has: ${guardLine}`,
    );
  }

  if (!existsSync(distDir)) {
    return [`${app}: no build folder at ${distDir}: build the app first.`];
  }

  const errors: string[] = [];
  const files = readBuildScripts(distDir);
  const scripts = files.map(({ text }) => text).join('\n');
  if (!scripts.includes(PROD_TEXT)) {
    errors.push(
      `'${PROD_TEXT}' is missing: the build dropped code behind import.meta.env.PROD, which every build sets to true.`,
    );
  }
  if (!scripts.includes(ON_TEXT)) {
    errors.push(
      `'${ON_TEXT}' is missing: the build dropped code behind APP_REACT_GUARD_ON, which the app's .env sets to "true". See docs/template/env.md.`,
    );
  }
  if (scripts.includes(OFF_TEXT)) {
    errors.push(
      `'${OFF_TEXT}' still ships: the build kept code behind APP_REACT_GUARD_OFF, which should be unset. See docs/template/env.md.`,
    );
  }

  const linkedMapFiles = files
    .filter(({ text }) => SOURCE_MAP_COMMENT.test(text))
    .map(({ file }) => file);
  if (linkedMapFiles.length > 0) {
    errors.push(
      `${linkedMapFiles.join(', ')} link a source map (sourceMappingURL): build hidden source maps instead. See docs/template/error-reporting.md.`,
    );
  }

  const sentryFiles = files
    .filter(({ text }) => text.includes(SENTRY_TEXT))
    .map(({ file }) => file);
  if (sentryFiles.length > 0 && !DSN_PATTERN.test(scripts)) {
    errors.push(
      `Sentry's code ships in a build without APP_REACT_SENTRY_DSN (${sentryFiles.join(', ')}). See docs/template/error-reporting.md.`,
    );
  }
  if (isFeaturesBuild && sentryFiles.length === 0) {
    errors.push(
      `Sentry's code is missing from a BUILD_PROFILE=features build: the app's .env.profile.features sets APP_REACT_SENTRY_DSN, so the build should load Sentry. See docs/template/build-profiles.md.`,
    );
  }
  const eagerFiles = readEagerFiles(distDir, files);
  const eagerSentryFiles = sentryFiles.filter((file) => eagerFiles.has(file));
  if (eagerSentryFiles.length > 0) {
    errors.push(
      `Sentry's code is in ${eagerSentryFiles.join(', ')}, which loads before the app starts: load it with import() instead.`,
    );
  }
  const sourcesByFile = readSourceFiles(distDir, appDir, files);
  if (sourcesByFile.size === 0) {
    errors.push(
      `no script has a source map, so the mock check can't run: build hidden source maps. See docs/template/error-reporting.md.`,
    );
  } else if (
    ![...sourcesByFile.values()].some((sources) => sources.has(guardSourcePath))
  ) {
    // Every build ships the guard file, so a map must list it. When none
    // does, readSourceFiles can't read this bundler's source paths, and the
    // mock check below would pass whatever the build loads.
    errors.push(
      `no source map lists ${guardSourcePath}, which every build ships, so the mock check can't find the mock's file: make readSourceFiles in build-output.ts read this bundler's source paths.`,
    );
  }
  const eagerMockFiles = [...eagerFiles].filter((file) =>
    sourcesByFile.get(file)?.has(mockSourcePath),
  );
  if (eagerMockFiles.length > 0) {
    errors.push(
      `the mock (${mockSourcePath}) is in ${eagerMockFiles.join(', ')}, which the page loads without import(): load it with import() instead.`,
    );
  }

  return errors.map((error) => `${app}: ${error}`);
}
