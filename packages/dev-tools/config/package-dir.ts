import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

/**
 * The folder of the package `specifier` imports from, found as the module at
 * `from` would import it: where the paths a package lists relative to itself
 * start.
 *
 * @param specifier - a package name or one of its exports: `zod`,
 *   `@scope/pkg/sub`
 * @param from - the file to resolve from, as a `file:` URL or an absolute
 *   path: a config's `import.meta.url`, or an app's package.json. A folder
 *   path resolves from the folder above it.
 * @throws when `specifier` can't be resolved from `from`, or no package.json
 *   above the resolved file has the package's name
 */
export function packageDir(specifier: string, from: string) {
  const name = specifier
    .split('/')
    .slice(0, specifier.startsWith('@') ? 2 : 1)
    .join('/');
  // Walk up to the package.json with the package's own name: some packages
  // keep a nameless package.json in a subfolder.
  let dir = dirname(createRequire(from).resolve(specifier));
  while (readName(dir) !== name) {
    const parent = dirname(dir);
    if (parent === dir) {
      throw new Error(`${specifier}: no package.json named ${name} above it`);
    }
    dir = parent;
  }
  return dir;
}

function readName(dir: string) {
  try {
    const pkg: unknown = JSON.parse(
      readFileSync(join(dir, 'package.json'), 'utf8'),
    );
    return typeof pkg === 'object' && pkg !== null && 'name' in pkg
      ? pkg.name
      : undefined;
  } catch {
    return undefined;
  }
}
