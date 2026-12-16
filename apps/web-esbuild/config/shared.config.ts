import { readBuildEnvironment } from '@repo/dev-tools/config/environment';
import { packageDir } from '@repo/dev-tools/config/package-dir';
import * as webTooling from '@repo/web/tooling';
import type * as esbuild from 'esbuild';
import browserslistToEsbuild from 'browserslist-to-esbuild';
import { copy } from 'esbuild-plugin-copy';
import { htmlPlugin } from '@craftamap/esbuild-plugin-html';
import path from 'path';
import { tailwindPlugin } from './tailwind-plugin';

export const buildEnvironment = readBuildEnvironment();

// web lists its folders relative to its own package folder.
const webDir = packageDir('@repo/web/tooling', import.meta.url);
export const webEnvDir = path.join(webDir, webTooling.envDir);
const publicFiles = path.join(webDir, webTooling.publicDir, '**', '*');

/**
 * The esbuild options the dev server and the build share, writing to `outdir`:
 * the entry, loaders, code splitting, the browserslist target, `index.html`
 * and web's public files.
 */
export function sharedOptions(
  outdir: string,
  {
    watchPublic,
  }: {
    /**
     * Whether to copy a public file again when it changes, as the dev server
     * needs.
     */
    readonly watchPublic: boolean;
  },
) {
  return {
    entryPoints: ['src/index.tsx'],
    bundle: true,
    // Set here: esbuild would read it from each file's nearest tsconfig.json,
    // and @repo/web's has no compiler options of its own.
    jsx: 'automatic',
    outdir,
    // Without it, JS refers to images relative to assets/, which breaks from
    // index.html at the root.
    publicPath: '/',
    metafile: true,
    loader: {
      '.png': 'file',
      '.webp': 'file',
      '.svg': 'file',
      '.woff2': 'file',
    },
    // Puts each dynamic import() in its own file, as Vite and Rspack do, so
    // lazy-loaded code (each page, the mocked API) loads after the app.
    splitting: true,
    format: 'esm',
    target: browserslistToEsbuild(),
    plugins: [
      tailwindPlugin(),
      htmlPlugin({
        files: [
          {
            entryPoints: ['src/index.tsx'],
            filename: 'index.html',
            htmlTemplate: 'src/index.html',
            scriptLoading: 'module',
            define: {
              title: process.env.APP_REACT_TITLE ?? '',
              mode: buildEnvironment,
            },
          },
        ],
      }),
      copy({
        resolveFrom: 'cwd',
        assets: {
          from: [publicFiles],
          to: [outdir],
        },
        watch: watchPublic,
      }),
    ],
  } satisfies esbuild.BuildOptions;
}
