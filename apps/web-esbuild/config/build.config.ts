import {
  defineEnvironmentVariables,
  loadEnvironmentVariables,
} from '@repo/dev-tools/config/environment';
import { packageDir } from '@repo/dev-tools/config/package-dir';
import * as webTooling from '@repo/web/tooling';
import * as esbuild from 'esbuild';
import browserslistToEsbuild from 'browserslist-to-esbuild';
import util from 'util';
import { copy } from 'esbuild-plugin-copy';
import { htmlPlugin } from '@craftamap/esbuild-plugin-html';
import fs from 'fs';
import path from 'path';

const debuglog = util.debuglog('web-esbuild');

if (!process.env.BUILD_ENVIRONMENT) {
  const errorMsg =
    'BUILD_ENVIRONMENT environment variable is not set. ' +
    'If you are running locally, edit .env file and run task from project root. ' +
    'IF on CI/CD, set the variable in your pipeline.';
  throw new Error(errorMsg);
}

const BUILD_DIR = 'dist';
// web lists its folders relative to its own package folder.
const webDir = packageDir('@repo/web/tooling', import.meta.url);
const webEnvDir = path.join(webDir, webTooling.envDir);
const webPublic = path.join(webDir, webTooling.publicDir);

const publicDir = path.join(webPublic, '**', '*');

// The build environment, as in Vite (--mode); esbuild has no modes of its own.
const MODE = process.env.BUILD_ENVIRONMENT;

const environmentVariables = loadEnvironmentVariables({
  envDir: webEnvDir,
  buildEnvironment: process.env.BUILD_ENVIRONMENT,
  devServer: false,
  customEnvVars: {
    BUNDLER: 'web-esbuild',
    MODE,
    PROD: true,
  },
});

debuglog('Runtime environment Variables:', environmentVariables);

// Leftovers from earlier builds would otherwise be deployed with the new ones.
fs.rmSync(BUILD_DIR, { recursive: true, force: true });

const buildResult = await esbuild.build({
  entryPoints: ['src/index.tsx'],
  bundle: true,
  // Set here: esbuild would read it from each file's nearest tsconfig.json, and
  // @repo/web's has no compiler options of its own.
  jsx: 'automatic',
  outdir: BUILD_DIR,
  // Content-hashed names under assets/ let hosts cache them for a year (see
  // infra deploy).
  entryNames: 'assets/[name]-[hash]',
  assetNames: 'assets/[name]-[hash]',
  // Puts each dynamic import() in its own file, as Vite and Rspack do, so it
  // loads after the app.
  splitting: true,
  chunkNames: 'assets/[name]-[hash]',
  // Without it, JS refers to images relative to assets/, which breaks from
  // index.html at the root.
  publicPath: '/',
  metafile: true,
  minify: true,
  // .map files without a sourceMappingURL comment: the deploy uploads them to
  // Sentry and deletes them.
  sourcemap: 'external',
  loader: {
    '.png': 'file',
    '.webp': 'file',
    '.svg': 'file',
  },
  format: 'esm',
  target: browserslistToEsbuild(),

  define: {
    ...defineEnvironmentVariables(environmentVariables),
    // esbuild otherwise picks React's development build whenever minify is off.
    'process.env.NODE_ENV': '"production"',
  },

  plugins: [
    htmlPlugin({
      files: [
        {
          entryPoints: ['src/index.tsx'],
          filename: 'index.html',
          htmlTemplate: 'src/index.html',
          scriptLoading: 'module',
          define: { title: process.env.APP_REACT_TITLE ?? '', mode: MODE },
        },
      ],
    }),
    copy({
      resolveFrom: 'cwd',
      assets: {
        from: [publicDir],
        to: [BUILD_DIR],
      },
      watch: false,
    }),
  ],

  // external: ['react', 'react-dom'],
});

debuglog('Build successful:', buildResult);
