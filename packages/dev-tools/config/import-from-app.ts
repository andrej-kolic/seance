/**
 * Loads the module a check command names on its command line, resolved from
 * the app that runs it, so dev-tools reads facts about a package it doesn't
 * depend on only through the app that does.
 */
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { z } from 'zod';
import { packageDir } from './package-dir';

/**
 * Imports `specifier` as `<appDir>/package.json` would, and checks it against
 * `schema`.
 *
 * @returns the module's checked exports, the file they came from, and the
 *   folder of its package, which the module's relative paths start from
 * @throws when the module can't be found, its exports don't match `schema`, or
 *   no package.json above it has its package's name
 */
export async function importFromApp<Schema extends z.ZodType>({
  appDir,
  specifier,
  schema,
}: {
  appDir: string;
  specifier: string;
  schema: Schema;
}): Promise<{ dir: string; file: string; exports: z.infer<Schema> }> {
  const appPackage = resolve(appDir, 'package.json');
  const file = createRequire(appPackage).resolve(specifier);
  const loaded: unknown = await import(pathToFileURL(file).href);
  const parsed = schema.safeParse(loaded);
  if (!parsed.success) {
    throw new Error(`${specifier} (${file}): ${parsed.error.message}`);
  }
  return {
    dir: packageDir(specifier, appPackage),
    file,
    exports: parsed.data,
  };
}
