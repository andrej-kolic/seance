/**
 * Reads a bundler app's build output, its source maps included, for the
 * checks that run on it after the build: env-guards-check.ts and
 * page-split-check.ts.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, normalize, resolve } from 'node:path';
import { z } from 'zod';

export interface BuildFile {
  file: string;
  text: string;
}

/**
 * The build's JavaScript files, with paths relative to `distDir`.
 * Source maps are left out: they hold the original source, so searching them
 * would find text the build dropped.
 */
export function readBuildScripts(distDir: string) {
  return readdirSync(distDir, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.[cm]?js$/.test(file))
    .map((file): BuildFile => ({
      file,
      text: readFileSync(join(distDir, file), 'utf8'),
    }));
}

// Each match's first group. Both patterns' groups are required, so the default
// never applies; it only satisfies noUncheckedIndexedAccess.
function firstGroups(text: string, pattern: RegExp) {
  return [...text.matchAll(pattern)].map(([, group = '']) => group);
}

/**
 * The scripts the page runs before the app starts, as paths relative to
 * `distDir`: the ones index.html loads and, following static imports, every
 * file they import. `import()` calls are not followed.
 */
export function readEagerFiles(distDir: string, files: readonly BuildFile[]) {
  const textByFile = new Map(files.map(({ file, text }) => [file, text]));
  const html = readFileSync(join(distDir, 'index.html'), 'utf8');
  const pending = firstGroups(html, /<script[^>]*\ssrc="([^"]+)"/g).map((src) =>
    normalize(src.replace(/^\//, '')),
  );
  const eager = new Set<string>();
  for (let file = pending.pop(); file !== undefined; file = pending.pop()) {
    const text = textByFile.get(file);
    if (eager.has(file) || text === undefined) continue;
    eager.add(file);
    for (const specifier of firstGroups(
      text,
      /\b(?:from|import)\s*["']([^"']+\.js)["']/g,
    )) {
      // esbuild writes imports from the site root (its publicPath), the others
      // relative to the file.
      pending.push(
        normalize(
          specifier.startsWith('/')
            ? specifier.slice(1)
            : join(dirname(file), specifier),
        ),
      );
    }
  }
  return eager;
}

const sourceMapSchema = z.object({
  sourceRoot: z.string().optional(),
  sources: z.array(z.string()),
});

// rspack writes each source as webpack://<app name>/<path relative to the app
// folder>, e.g. webpack://web-rspack/../../packages/core/src/index.ts. A scoped
// name has a slash of its own: webpack://@acme/web/../../packages/….
const WEBPACK_SOURCE = /^webpack:\/\/(?:@[^/]+\/)?[^/]*\//;

/**
 * The source files behind each script that has a source map next to it
 * (`<script>.map`), as absolute paths: `assets/index.js` →
 * `{ '/repo/packages/core/src/index.ts', … }`. A script without a map, such as
 * a tiny one Vite writes no map for, is left out.
 *
 * @param appDir - the app folder, where rspack's `webpack://` paths start
 */
export function readSourceFiles(
  distDir: string,
  appDir: string,
  files: readonly BuildFile[],
) {
  const sourcesByFile = new Map<string, Set<string>>();
  for (const { file } of files) {
    const mapPath = join(distDir, `${file}.map`);
    if (!existsSync(mapPath)) continue;
    const { sourceRoot = '', sources } = sourceMapSchema.parse(
      JSON.parse(readFileSync(mapPath, 'utf8')),
    );
    sourcesByFile.set(
      file,
      new Set(
        sources.map((source) =>
          WEBPACK_SOURCE.test(source)
            ? resolve(appDir, source.replace(WEBPACK_SOURCE, ''))
            : resolve(dirname(mapPath), sourceRoot, source),
        ),
      ),
    );
  }
  return sourcesByFile;
}
