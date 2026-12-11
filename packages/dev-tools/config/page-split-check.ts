/**
 * The check behind `dev-tools-check-page-split`: a bundler app's build must
 * load each page in its own file, so no page's component is in the scripts that
 * run before the app starts.
 */
import { existsSync } from 'node:fs';
import { readBuildScripts, readEagerFiles } from './build-output';

/**
 * A page the build must load in its own file: its route path, the file that
 * renders it, and the data-testid that only it renders.
 */
export interface Page {
  path: string;
  source: string;
  testId: string;
}

/**
 * Checks the build in `distDir`: no page's component may be in
 * index.html's scripts or their static imports.
 * A page is found by its data-testid. Also fails when there is no build folder,
 * or when a page's data-testid is missing from the whole build, since the check
 * would then prove nothing.
 *
 * @returns one message per failure; empty when the build passes
 */
export function checkPageSplit({
  app,
  distDir,
  pages,
  pagesFile,
}: {
  /** The app's name, which starts each message. */
  app: string;
  /** The app's build output folder. */
  distDir: string;
  pages: readonly Page[];
  /** Where `pages` is written, for the message that says to update it. */
  pagesFile: string;
}) {
  if (!existsSync(distDir)) {
    return [`${app}: no build folder at ${distDir}: build the app first.`];
  }

  const files = readBuildScripts(distDir);
  const eagerFiles = readEagerFiles(distDir, files);
  const errors: string[] = [];

  for (const { path, source, testId } of pages) {
    // As a string literal in any quotes: Vite's minifier writes backticks, the
    // others double quotes.
    const marker = new RegExp(`["'\`]${testId}["'\`]`);
    const pageFiles = files
      .filter(({ text }) => marker.test(text))
      .map(({ file }) => file);
    if (pageFiles.length === 0) {
      errors.push(
        `no script has '${testId}', the data-testid of ${path} in ${source}: update the page list in ${pagesFile}.`,
      );
      continue;
    }
    const eagerPageFiles = pageFiles.filter((file) => eagerFiles.has(file));
    if (eagerPageFiles.length > 0) {
      errors.push(
        `${path}'s component is in ${eagerPageFiles.join(', ')}, which loads before the app starts: import it only from its .lazy.tsx route file.`,
      );
    }
  }

  return errors.map((error) => `${app}: ${error}`);
}
