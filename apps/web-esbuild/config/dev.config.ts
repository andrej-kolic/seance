import * as esbuild from 'esbuild';
import pkg from '../package.json' with { type: 'json' };
import {
  defineEnvironmentVariables,
  loadEnvironmentVariables,
} from '@repo/dev-tools/config/environment';
import fs from 'fs';
import util from 'util';
import path from 'path';
import { buildEnvironment, sharedOptions, webEnvDir } from './shared.config';

const debuglog = util.debuglog('web-esbuild');

const DEV_DIR = 'dev';

const environmentVariables = loadEnvironmentVariables({
  envDir: webEnvDir,
  buildEnvironment,
  devServer: true,
  customEnvVars: {
    BUNDLER: 'web-esbuild',
    // The build environment, as in Vite (--mode); esbuild has no modes of its
    // own.
    MODE: buildEnvironment,
    PROD: false,
  },
});

debuglog('Runtime environment Variables:', environmentVariables);

async function dev() {
  // Hashed chunks from earlier runs would otherwise pile up in dev/.
  fs.rmSync(DEV_DIR, { recursive: true, force: true });

  const ctx = await esbuild.context({
    ...sharedOptions(DEV_DIR, { watchPublic: true }),
    sourcemap: true,
    logLevel: 'info',
    define: defineEnvironmentVariables(environmentVariables),
  });

  await ctx.watch();

  const { hosts, port } = await ctx.serve({
    servedir: DEV_DIR,
    // Serve index.html for paths with no file, so deep links like /settings
    // load the app.
    fallback: path.join(DEV_DIR, 'index.html'),
    port: pkg.devPort,
  });

  debuglog(`Dev server running at: http://${hosts[0]}:${String(port)}`);
}

void dev();
