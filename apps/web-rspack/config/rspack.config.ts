import path from 'node:path';
import pkg from '../package.json' with { type: 'json' };
import util from 'util';
import { rspack, type Configuration } from '@rspack/core';
import tailwindcss from '@tailwindcss/postcss';
import { ReactRefreshRspackPlugin } from '@rspack/plugin-react-refresh';
import {
  defineEnvironmentVariables,
  loadEnvironmentVariables,
  readBuildEnvironment,
} from '@repo/dev-tools/config/environment';
import { packageDir } from '@repo/dev-tools/config/package-dir';
import * as webTooling from '@repo/web/tooling';

// web lists its folders relative to its own package folder.
const webDir = packageDir('@repo/web/tooling', import.meta.url);
const webEnvDir = path.join(webDir, webTooling.envDir);
const webPublic = path.join(webDir, webTooling.publicDir);

const distPath = path.resolve('dist');
// The mocked RPC's module, which @repo/web imports when an APP_REACT_RPC_URL_*
// is "mock".
const MOCK_ENTRY = /[\\/]core[\\/]src[\\/]mocks[\\/]connection\.ts$/;

const debuglog = util.debuglog('web-rspack');

interface RspackConfigOptions {
  mode: 'development' | 'production';
  config: string;
  env: Record<string, string | boolean>;
}

const rspackConfig = (
  env: Record<string, string | boolean>,
  options: RspackConfigOptions,
): Configuration => {
  debuglog('RspackConfigOptions:', options);

  const buildEnvironment = readBuildEnvironment();

  const environmentVariables = loadEnvironmentVariables({
    envDir: webEnvDir,
    buildEnvironment,
    // The Rspack CLI sets RSPACK_SERVE only for `rspack serve`; --mode can be
    // development in a build too.
    devServer: env.RSPACK_SERVE === true,
    customEnvVars: {
      BUNDLER: 'web-rspack',
      // The build environment, as in Vite (--mode); options.mode is only
      // Rspack's own build mode.
      MODE: buildEnvironment,
      PROD: options.mode === 'production',
    },
  });

  debuglog('Runtime environment Variables:', environmentVariables);

  // Hashes only in production: in dev they slow rebuilds and nothing caches the
  // files.
  const hash = options.mode === 'production' ? '-[contenthash:8]' : '';

  // Fast Refresh needs the dev server's hot updates, which a build made with
  // --mode development has none of. The plugin also turns itself off when
  // NODE_ENV is production; swc must then leave out the refresh calls too, or
  // every component throws `$RefreshSig$ is not defined`.
  const fastRefresh =
    options.mode === 'development' &&
    env.RSPACK_SERVE === true &&
    process.env.NODE_ENV !== 'production';

  return {
    entry: './src/index.tsx',

    // Reads the root package.json browserslist; swc-loader and the CSS minifier
    // inherit it.
    target: 'browserslist',

    // Content-hashed names under assets/ let hosts cache them for a year (see
    // infra deploy).
    output: {
      path: distPath,
      // Absolute asset URLs, so a deep link like /settings/x still loads
      // /assets/...; the app must be served from the domain root.
      publicPath: '/',
      filename: `assets/[name]${hash}.js`,
      chunkFilename: `assets/[name]${hash}.js`,
      cssFilename: `assets/[name]${hash}.css`,
      cssChunkFilename: `assets/[name]${hash}.css`,
      assetModuleFilename: `assets/[name]${hash}[ext]`,
      clean: true,
    },

    // Production: .map files without a sourceMappingURL comment; the deploy
    // uploads them to Sentry and deletes them.
    // Development: the plugin below writes the maps instead.
    devtool: options.mode === 'production' ? 'hidden-source-map' : false,

    resolve: {
      extensions: ['.ts', '.tsx', '.js', '.jsx'],
    },

    // Names the lazy-loaded files of Sentry and of the mocked RPC
    // sentry-*.js and connection-*.js, as Vite and esbuild do. The size check
    // measures Sentry's file on its own: see
    // packages/dev-tools/config/size-limit.ts.
    optimization: {
      splitChunks: {
        cacheGroups: {
          sentry: {
            test: /[\\/](@sentry|@sentry-internal|error-reporting[\\/]sentry)/,
            name: 'sentry',
            chunks: 'async',
            enforce: true,
          },
          // Every module only the mocked RPC's file uses, so code shared with
          // other files, such as Zod, stays out of it. Rspack drops
          // webpackChunkName comments, so the file is found by its entry.
          mockConnection: {
            test: (module, { chunkGraph }) =>
              chunkGraph
                .getModuleChunks(module)
                .every((chunk) =>
                  chunkGraph
                    .getChunkModules(chunk)
                    .some((m) => MOCK_ENTRY.test(m.nameForCondition() ?? '')),
                ),
            name: 'connection',
            chunks: 'async',
            enforce: true,
          },
        },
      },
    },

    plugins: [
      new rspack.DefinePlugin(defineEnvironmentVariables(environmentVariables)),

      new rspack.HtmlRspackPlugin({
        template: `./src/index.html`,
        templateParameters: {
          title: process.env.APP_REACT_TITLE ?? '',
          mode: buildEnvironment,
        },
      }),

      // tsdown lists logger.ts in the ignoreList of @repo/commons' source map,
      // but Rspack leaves that list out of the map it writes. Without it,
      // Chrome's console links each log message to logger.ts instead of the
      // line that logged it, so this plugin lists logger.ts again.
      // Why: docs/template/decisions/T0039-logger-in-commons.md
      ...(options.mode === 'development'
        ? [
            new rspack.SourceMapDevToolPlugin({
              filename: '[file].map',
              module: true,
              columns: false,
              ignoreList: /packages[\\/]commons[\\/]src[\\/]logger\.ts$/,
            }),
          ]
        : []),

      ...(fastRefresh ? [new ReactRefreshRspackPlugin()] : []),

      new rspack.CopyRspackPlugin({
        patterns: [
          {
            from: webPublic,
            to: distPath,
          },
        ],
      }),
    ],

    module: {
      rules: [
        {
          test: /\.tsx?$/,
          exclude: /node_modules\/(?!@repo)/,
          loader: 'builtin:swc-loader',
          options: {
            jsc: {
              parser: { syntax: 'typescript', tsx: true },
              transform: {
                react: {
                  runtime: 'automatic',
                  development: options.mode === 'development',
                  refresh: fastRefresh,
                },
              },
            },
          },
          type: 'javascript/auto',
        },
        {
          // Compiled workspace packages (@repo/commons dist/) ship modern
          // syntax; lower it to the browserslist target. Matches by real path,
          // so they are not under node_modules.
          test: /\.[cm]?js$/,
          exclude: /node_modules/,
          loader: 'builtin:swc-loader',
          type: 'javascript/auto',
        },
        {
          test: /\.css$/i,
          loader: 'postcss-loader',
          options: { postcssOptions: { plugins: [tailwindcss()] } },
          type: 'css',
        },
        {
          test: /\.(?:ico|gif|png|jpg|jpeg|jp2|svg|webp)$/i,
          type: 'asset/resource',
        },
      ],
    },

    devServer: {
      port: pkg.devPort,
      historyApiFallback: true, // proxy requests through a specified index page (enable reload without 404)
      hot: true,
      open: false,
      client: {
        overlay: false,
      },
    },
  };
};

export default rspackConfig;
