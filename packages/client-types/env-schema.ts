import { z } from 'zod';

// TODO: extract into its own package (e.g. @repo/env-schema) when the React
// Native app needs it without the web asset types.

const RPC_URL_MESSAGE = 'must be "mock" or a Solana RPC URL: see docs/rpc.md';

// A network's RPC address, or "mock" to run the mocked RPC in the browser
// (docs/rpc.md).
const rpcUrlSchema = z.union(
  [z.literal('mock'), z.url(RPC_URL_MESSAGE)],
  RPC_URL_MESSAGE,
);

/**
 * Shape of the `import.meta.env` values the bundlers inject into the app.
 * Strict: an `APP_REACT_*` variable missing from here fails the build, so add
 * new ones here first.
 */
export const environmentSchema = z.strictObject({
  BUILD_ENVIRONMENT: z.enum(['development', 'staging', 'production']),
  BUNDLER: z.enum(['web-vite', 'web-rspack', 'web-esbuild']),
  MODE: z.string().min(1),
  // true in a production build, false in the dev server; MODE names the build
  // environment instead.
  PROD: z.boolean(),
  // The git commit the build is made from, for the Sentry release name; unset
  // outside a git checkout.
  GIT_COMMIT: z
    .string()
    .regex(/^[0-9a-f]{40}$/)
    .optional(),

  APP_REACT_ENV_FILE: z.string().min(1),
  APP_REACT_TITLE: z.string().min(1),
  // Regex recommended by semver.org: https://semver.org/#is-there-a-suggested-regular-expression-regex-to-check-a-semver-string
  APP_REACT_VERSION: z
    .string()
    .regex(
      /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/,
      'must be a semver version like 1.2.3 or 1.2.3-rc.1',
    ),

  // Test switches: `pnpm check:env-guards` checks that every build keeps the
  // code GUARD_ON guards and drops the code GUARD_OFF guards.
  // Optional, like a real switch; GUARD_ON is "true" in packages/web/.env, and
  // no committed file sets GUARD_OFF.
  APP_REACT_GUARD_ON: z.literal('true').optional(),
  APP_REACT_GUARD_OFF: z.literal('true').optional(),

  // One RPC address per Solana network; the page lists only the networks that
  // have one (docs/decisions/0005-page-picks-the-solana-network.md).
  APP_REACT_RPC_URL_DEVNET: rpcUrlSchema,
  APP_REACT_RPC_URL_TESTNET: rpcUrlSchema,
  // Unset hides mainnet: Solana's public address is not for production, so it
  // must be a proxy that holds a provider's key. Never "mock". Empty counts as
  // unset, as for APP_REACT_SENTRY_DSN.
  APP_REACT_RPC_URL_MAINNET: z
    .union([z.url(), z.literal('')])
    .transform((value) => value || undefined)
    .optional(),
  // Mainnet's WebSocket, which confirms each send, when it isn't the
  // APP_REACT_RPC_URL_MAINNET address with `wss` for `https`: the seance-api
  // proxy answers only HTTP. Unset or empty keeps that address.
  APP_REACT_RPC_SUBSCRIPTIONS_URL_MAINNET: z
    .union([
      z.url({ protocol: /^wss?$/, error: 'must be a ws:// or wss:// URL' }),
      z.literal(''),
    ])
    .transform((value) => value || undefined)
    .optional(),

  // Unset turns error reporting off; see docs/template/error-reporting.md.
  // An empty value counts as unset: CI passes an empty string when the repo
  // variable doesn't exist.
  APP_REACT_SENTRY_DSN: z
    .union([z.url(), z.literal('')])
    .transform((value) => value || undefined)
    .optional(),
  // Share of visits that send Web Vitals, 0 to 1; only builds with
  // APP_REACT_SENTRY_DSN use it.
  // Unset or empty is 0.1: z.coerce.number() alone would turn "" into 0 and
  // stop Web Vitals silently.
  APP_REACT_SENTRY_TRACES_SAMPLE_RATE: z
    .union([
      z.literal('').transform(() => undefined),
      z.coerce.number().min(0).max(1),
    ])
    .optional()
    .transform((value) => value ?? 0.1),
});

/**
 * Validated environment values; `env.d.ts` builds `import.meta.env` types from
 * it.
 */
export type EnvironmentVariables = z.infer<typeof environmentSchema>;
