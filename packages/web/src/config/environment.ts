import type { EnvironmentVariables } from '@repo/client-types/env-schema';

const environmentVariables = Object.freeze({
  BUILD_ENVIRONMENT: import.meta.env.BUILD_ENVIRONMENT,
  BUNDLER: import.meta.env.BUNDLER,
  MODE: import.meta.env.MODE,
  PROD: import.meta.env.PROD,

  APP_REACT_ENV_FILE: import.meta.env.APP_REACT_ENV_FILE,
  APP_REACT_TITLE: import.meta.env.APP_REACT_TITLE,
  APP_REACT_RPC_URL_DEVNET: import.meta.env.APP_REACT_RPC_URL_DEVNET,
  APP_REACT_RPC_URL_TESTNET: import.meta.env.APP_REACT_RPC_URL_TESTNET,
  APP_REACT_RPC_URL_MAINNET: import.meta.env.APP_REACT_RPC_URL_MAINNET,
  APP_REACT_RPC_SUBSCRIPTIONS_URL_MAINNET: import.meta.env
    .APP_REACT_RPC_SUBSCRIPTIONS_URL_MAINNET,
  APP_REACT_VERSION: import.meta.env.APP_REACT_VERSION,
  APP_REACT_SENTRY_TRACES_SAMPLE_RATE: import.meta.env
    .APP_REACT_SENTRY_TRACES_SAMPLE_RATE,
} satisfies EnvironmentVariables);

// TODO: rename to getRuntimeEnvVariables() or getAppconfig()
/**
 * Returns bundler-injected app config from import.meta.env.
 * Values are fixed at build time, not read from runtime process.env.
 */
export function getEnvironmentVariables() {
  return environmentVariables;
}
