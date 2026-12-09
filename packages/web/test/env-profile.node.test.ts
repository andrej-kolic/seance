import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { describe, expect, it } from 'vitest';
import { environmentSchema } from '@repo/client-types/env-schema';

function readWebEnvFile(name: string) {
  return parseEnv(readFileSync(new URL(`../${name}`, import.meta.url), 'utf8'));
}

// Every check build loads .env.profile after the stage's file, so its values
// replace the stage's: no check calls a real address.
const profileValues = readWebEnvFile('.env.profile');

describe('.env.profile', () => {
  // WebSocket addresses too: mainnet's subscriptions go to one.
  const isUrl = (value: string) => /^(https?|wss?):\/\//.test(value);
  // A stage without a committed file sets nothing. `.env.dev-server` counts:
  // a check run on the dev server (verify-dev.yml) loads it too.
  const committedFiles = [
    '.env',
    '.env.dev-server',
    ...environmentSchema.shape.BUILD_ENVIRONMENT.options.map(
      (stage) => `.env.${stage}`,
    ),
  ].filter((name) => existsSync(new URL(`../${name}`, import.meta.url)));

  it('sets every key that .env, a stage file or .env.dev-server sets to an address, so no check build calls a real one', () => {
    const addressKeys = committedFiles.flatMap((name) =>
      Object.entries(readWebEnvFile(name))
        .filter(([, value]) => value !== undefined && isUrl(value))
        .map(([key]) => key),
    );

    expect(Object.keys(profileValues)).toEqual(
      expect.arrayContaining(addressKeys),
    );
  });

  it('points every address at a .test host, which never resolves', () => {
    const addresses = Object.values(profileValues).filter(
      (value): value is string => value !== undefined && isUrl(value),
    );

    expect(addresses.length).toBeGreaterThan(0);
    for (const address of addresses) {
      expect(new URL(address).hostname).toMatch(/\.test$/);
    }
  });
});

// The features build loads .env.profile, then .env.profile.features last, so
// no other file overrides these values; dev-tools' loader tests cover that
// order. Mainnet's RPC addresses, an optional feature, come from .env.profile.
const features = {
  ...profileValues,
  ...readWebEnvFile('.env.profile.features'),
};

describe('.env.profile.features', () => {
  // Not optional features: computed by the loader, or test switches for pnpm
  // check:env-guards.
  const notFeatures = new Set([
    'GIT_COMMIT',
    'APP_REACT_GUARD_ON',
    'APP_REACT_GUARD_OFF',
  ]);

  it('sets every optional key in the env schema, so the features build turns every feature on', () => {
    const optionalKeys = Object.entries(environmentSchema.shape)
      .filter(([, schema]) => schema.safeParse(undefined).success)
      .map(([key]) => key)
      .filter((key) => !notFeatures.has(key));
    const setKeys = Object.entries(features)
      .filter(([, value]) => value !== '')
      .map(([key]) => key);

    expect(optionalKeys.length).toBeGreaterThan(0);
    expect(setKeys).toEqual(expect.arrayContaining(optionalKeys));
  });

  it('samples every visit, so the web vitals E2E test always gets its spans', () => {
    const { shape } = environmentSchema;

    expect(
      shape.APP_REACT_SENTRY_TRACES_SAMPLE_RATE.parse(
        features.APP_REACT_SENTRY_TRACES_SAMPLE_RATE,
      ),
    ).toBe(1);
    expect(
      shape.APP_REACT_SENTRY_DSN.parse(features.APP_REACT_SENTRY_DSN),
    ).toBeDefined();
  });
});
