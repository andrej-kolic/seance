/**
 * Check a bundler app's build output for its env guards, Sentry's and the
 * mock's guards, and linked source maps.
 *
 * Usage: each bundler app's `check:env-guards` script, run in the app's folder
 * by Turbo after its build, naming the app's build folder and the module that
 * exports the app's `envGuardsFile`, a path relative to that module's package,
 * and its `mockModule`, a specifier that module imports:
 *   dev-tools-check-env-guards <build-dir> <module>
 *
 * Exits 1 if any check fails. Invoked via `dev-tools-check-env-guards`
 * (bin/check-env-guards.js → run-ts.js).
 */

import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { z } from 'zod';
import { checkEnvGuards } from '../config/env-guards-check';
import { importFromApp } from '../config/import-from-app';

const [buildDir, specifier] = process.argv.slice(2);
if (!buildDir || !specifier) {
  console.error(
    '✖ Usage: dev-tools-check-env-guards <build-dir> <module that exports envGuardsFile and mockModule>',
  );
  process.exit(1);
}

const appDir = process.cwd();
const {
  dir,
  file,
  exports: { envGuardsFile, mockModule },
} = await importFromApp({
  appDir,
  specifier,
  schema: z.object({ envGuardsFile: z.string(), mockModule: z.string() }),
});
const isFeaturesBuild = process.env.BUILD_PROFILE === 'features';
const errors = checkEnvGuards({
  appDir,
  distDir: resolve(buildDir),
  isFeaturesBuild,
  guardSourcePath: join(dir, envGuardsFile),
  // Resolved from the module that names it: the app may not depend on the
  // mock's package itself.
  mockSourcePath: createRequire(file).resolve(mockModule),
});

if (errors.length > 0) {
  console.error(errors.map((error) => `✖ ${error}`).join('\n'));
  process.exit(1);
}

console.log(
  `✓ Env guards: ${basename(appDir)} keeps code behind PROD and a set value, drops it behind an unset one, loads Sentry only with a DSN${isFeaturesBuild ? ' (and has it, on features)' : ''}, after the app, keeps the mock out of the scripts that load before the app, and links no source map.`,
);
