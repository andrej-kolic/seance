import {
  defineEnvironmentVariables,
  loadEnvironmentVariables,
} from '@repo/dev-tools/config/environment';
import * as esbuild from 'esbuild';
import util from 'util';
import fs from 'fs';
import { buildEnvironment, sharedOptions, webEnvDir } from './shared.config';

const debuglog = util.debuglog('web-esbuild');

const BUILD_DIR = 'dist';

const environmentVariables = loadEnvironmentVariables({
  envDir: webEnvDir,
  buildEnvironment,
  devServer: false,
  customEnvVars: {
    BUNDLER: 'web-esbuild',
    // The build environment, as in Vite (--mode); esbuild has no modes of its
    // own.
    MODE: buildEnvironment,
    PROD: true,
  },
});

debuglog('Runtime environment Variables:', environmentVariables);

// Leftovers from earlier builds would otherwise be deployed with the new ones.
fs.rmSync(BUILD_DIR, { recursive: true, force: true });

const buildResult = await esbuild.build({
  ...sharedOptions(BUILD_DIR, { watchPublic: false }),
  // Content-hashed names under assets/ let hosts cache them for a year (see
  // infra deploy).
  entryNames: 'assets/[name]-[hash]',
  assetNames: 'assets/[name]-[hash]',
  chunkNames: 'assets/[name]-[hash]',
  minify: true,
  // .map files without a sourceMappingURL comment: the deploy uploads them to
  // Sentry and deletes them.
  sourcemap: 'external',
  define: {
    ...defineEnvironmentVariables(environmentVariables),
    // esbuild otherwise picks React's development build whenever minify is off.
    'process.env.NODE_ENV': '"production"',
  },
});

debuglog('Build successful:', buildResult);
