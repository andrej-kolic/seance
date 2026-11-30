/**
 * Check that a bundler app's build loads each page in its own file.
 *
 * Usage: each bundler app's `check:page-split` script, run in the app's folder
 * by Turbo after its build, naming the app's build folder and the module that
 * exports the app's `pages`:
 *   dev-tools-check-page-split <build-dir> <module>
 *
 * Exits 1 if any check fails. Invoked via `dev-tools-check-page-split`
 * (bin/check-page-split.js → run-ts.js).
 */

import { basename, resolve } from 'node:path';
import { z } from 'zod';
import { importFromApp } from '../config/import-from-app';
import { checkPageSplit } from '../config/page-split-check';

const [buildDir, specifier] = process.argv.slice(2);
if (!buildDir || !specifier) {
  console.error(
    '✖ Usage: dev-tools-check-page-split <build-dir> <module that exports pages>',
  );
  process.exit(1);
}

const appDir = process.cwd();
const {
  file: pagesFile,
  exports: { pages },
} = await importFromApp({
  appDir,
  specifier,
  schema: z.object({
    pages: z
      .array(
        z.object({ path: z.string(), source: z.string(), testId: z.string() }),
      )
      .nonempty(),
  }),
});
const errors = checkPageSplit({
  app: basename(appDir),
  distDir: resolve(buildDir),
  pages,
  pagesFile,
});

if (errors.length > 0) {
  console.error(errors.map((error) => `✖ ${error}`).join('\n'));
  process.exit(1);
}

console.log(
  `✓ Page split: ${basename(appDir)} loads ${pages.map(({ path }) => path).join(', ')} in their own files.`,
);
