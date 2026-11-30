import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { describe, expect, it } from 'vitest';
import { environmentSchema } from '@repo/client-types/env-schema';

// The features build loads .env.features last, so no other file overrides
// these values; dev-tools' loader tests cover that order.
const features = parseEnv(
  readFileSync(new URL('../.env.features', import.meta.url), 'utf8'),
);

describe('.env.features', () => {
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
