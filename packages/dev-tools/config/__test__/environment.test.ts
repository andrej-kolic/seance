import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  defineEnvironmentVariables,
  loadEnvironmentVariables,
  readBuildEnvironment,
  readEnvFiles,
} from '../environment';

const VALID_ENV_FILE = [
  'APP_REACT_TITLE="Test App"',
  'APP_REACT_ENV_FILE=".env"',
  'APP_REACT_VERSION="1.2.3"',
  'APP_REACT_RPC_URL_DEVNET="mock"',
  'APP_REACT_RPC_URL_TESTNET="mock"',
].join('\n');

let envDir: string;
let originalEnv: NodeJS.ProcessEnv;

function writeEnvFile(contents: string, name = '.env') {
  writeFileSync(join(envDir, name), contents);
}

function load({
  devServer = false,
  customEnvVars = { BUNDLER: 'web-vite', MODE: 'production', PROD: true },
}: {
  devServer?: boolean;
  customEnvVars?: Record<string, string | boolean>;
} = {}) {
  return loadEnvironmentVariables({
    envDir,
    buildEnvironment: 'staging',
    devServer,
    customEnvVars,
  });
}

beforeEach(() => {
  envDir = mkdtempSync(join(tmpdir(), 'dev-tools-env-'));
  originalEnv = process.env;
  // dotenv-flow writes into process.env; give each test its own copy without
  // APP_REACT_* keys or a profile.
  process.env = Object.fromEntries(
    Object.entries(originalEnv).filter(
      ([key]) => !key.startsWith('APP_REACT') && key !== 'BUILD_PROFILE',
    ),
  );
});

afterEach(() => {
  process.env = originalEnv;
  rmSync(envDir, { recursive: true, force: true });
});

describe('readBuildEnvironment', () => {
  it('returns BUILD_ENVIRONMENT when it is set', () => {
    process.env.BUILD_ENVIRONMENT = 'staging';

    expect(readBuildEnvironment()).toBe('staging');
  });

  it('throws saying where to set it when BUILD_ENVIRONMENT is unset', () => {
    delete process.env.BUILD_ENVIRONMENT;

    expect(() => readBuildEnvironment()).toThrow(
      /BUILD_ENVIRONMENT environment variable is not set\. If you are running locally, edit \.env/,
    );
  });

  it('throws when BUILD_ENVIRONMENT is empty', () => {
    process.env.BUILD_ENVIRONMENT = '';

    expect(() => readBuildEnvironment()).toThrow(/BUILD_ENVIRONMENT/);
  });
});

describe('loadEnvironmentVariables', () => {
  it('returns the validated variables when the env is valid', () => {
    writeEnvFile(VALID_ENV_FILE);

    expect(load()).toEqual({
      APP_REACT_TITLE: 'Test App',
      APP_REACT_ENV_FILE: '.env',
      APP_REACT_VERSION: '1.2.3',
      APP_REACT_RPC_URL_DEVNET: 'mock',
      APP_REACT_RPC_URL_TESTNET: 'mock',
      BUILD_ENVIRONMENT: 'staging',
      BUNDLER: 'web-vite',
      MODE: 'production',
      PROD: true,
      APP_REACT_SENTRY_TRACES_SAMPLE_RATE: 0.1,
    });
  });

  it('throws naming the variable when a required one is missing', () => {
    writeEnvFile('APP_REACT_ENV_FILE=".env"\nAPP_REACT_VERSION="1.2.3"');

    expect(() => load()).toThrow(/APP_REACT_TITLE/);
  });

  it('throws when APP_REACT_VERSION is not semver', () => {
    writeEnvFile(VALID_ENV_FILE.replace('1.2.3', 'latest'));

    expect(() => load()).toThrow(/must be a semver version/);
  });

  it('accepts a pre-release and build suffix in APP_REACT_VERSION', () => {
    writeEnvFile(VALID_ENV_FILE.replace('1.2.3', '1.2.3-rc.1+build.5'));

    expect(load().APP_REACT_VERSION).toBe('1.2.3-rc.1+build.5');
  });

  it('treats an empty APP_REACT_SENTRY_DSN as unset', () => {
    process.env.APP_REACT_SENTRY_DSN = '';
    writeEnvFile(VALID_ENV_FILE);

    expect(load().APP_REACT_SENTRY_DSN).toBeUndefined();
  });

  it('throws saying what to set when APP_REACT_RPC_URL_TESTNET is missing', () => {
    writeEnvFile(
      VALID_ENV_FILE.replace('APP_REACT_RPC_URL_TESTNET="mock"', ''),
    );

    expect(() => load()).toThrow(
      /must be "mock" or a Solana RPC URL.*\n.*APP_REACT_RPC_URL_TESTNET/,
    );
  });

  it.each(['', 'true', 'not-a-url'])(
    'throws saying what to set when APP_REACT_RPC_URL_DEVNET is "%s"',
    (value) => {
      process.env.APP_REACT_RPC_URL_DEVNET = value;
      writeEnvFile(VALID_ENV_FILE);

      expect(() => load()).toThrow(
        /must be "mock" or a Solana RPC URL.*\n.*APP_REACT_RPC_URL_DEVNET/,
      );
    },
  );

  it('lets a URL from the shell beat "mock" in the file', () => {
    process.env.APP_REACT_RPC_URL_DEVNET = 'https://api.devnet.solana.com';
    writeEnvFile(VALID_ENV_FILE);

    expect(load().APP_REACT_RPC_URL_DEVNET).toBe(
      'https://api.devnet.solana.com',
    );
  });

  it('treats an empty APP_REACT_RPC_URL_MAINNET as unset', () => {
    process.env.APP_REACT_RPC_URL_MAINNET = '';
    writeEnvFile(VALID_ENV_FILE);

    expect(load().APP_REACT_RPC_URL_MAINNET).toBeUndefined();
  });

  it('accepts "mock" for APP_REACT_RPC_URL_MAINNET', () => {
    process.env.APP_REACT_RPC_URL_MAINNET = 'mock';
    writeEnvFile(VALID_ENV_FILE);

    expect(load().APP_REACT_RPC_URL_MAINNET).toBe('mock');
  });

  it('rejects an APP_REACT_RPC_URL_MAINNET that is neither "mock" nor a URL', () => {
    process.env.APP_REACT_RPC_URL_MAINNET = 'mainnet';
    writeEnvFile(VALID_ENV_FILE);

    expect(() => load()).toThrow(
      /must be "mock" or a Solana RPC URL.*\n.*APP_REACT_RPC_URL_MAINNET/,
    );
  });

  it('accepts a wss URL for APP_REACT_RPC_SUBSCRIPTIONS_URL_MAINNET', () => {
    process.env.APP_REACT_RPC_SUBSCRIPTIONS_URL_MAINNET =
      'wss://solana-rpc.publicnode.com';
    writeEnvFile(VALID_ENV_FILE);

    expect(load().APP_REACT_RPC_SUBSCRIPTIONS_URL_MAINNET).toBe(
      'wss://solana-rpc.publicnode.com',
    );
  });

  it('rejects an https URL for APP_REACT_RPC_SUBSCRIPTIONS_URL_MAINNET', () => {
    process.env.APP_REACT_RPC_SUBSCRIPTIONS_URL_MAINNET =
      'https://solana-rpc.publicnode.com';
    writeEnvFile(VALID_ENV_FILE);

    expect(() => load()).toThrow(/APP_REACT_RPC_SUBSCRIPTIONS_URL_MAINNET/);
  });

  it('throws when APP_REACT_SENTRY_DSN is not a URL', () => {
    writeEnvFile(`${VALID_ENV_FILE}\nAPP_REACT_SENTRY_DSN="not-a-url"`);

    expect(() => load()).toThrow(/APP_REACT_SENTRY_DSN/);
  });

  it('reads APP_REACT_SENTRY_TRACES_SAMPLE_RATE as a number', () => {
    writeEnvFile(
      `${VALID_ENV_FILE}\nAPP_REACT_SENTRY_TRACES_SAMPLE_RATE="0.25"`,
    );

    expect(load().APP_REACT_SENTRY_TRACES_SAMPLE_RATE).toBe(0.25);
  });

  it('treats an empty APP_REACT_SENTRY_TRACES_SAMPLE_RATE as unset', () => {
    process.env.APP_REACT_SENTRY_TRACES_SAMPLE_RATE = '';
    writeEnvFile(VALID_ENV_FILE);

    expect(load().APP_REACT_SENTRY_TRACES_SAMPLE_RATE).toBe(0.1);
  });

  it.each(['1.5', '-0.1', 'all'])(
    'throws when APP_REACT_SENTRY_TRACES_SAMPLE_RATE is %s',
    (rate) => {
      writeEnvFile(
        `${VALID_ENV_FILE}\nAPP_REACT_SENTRY_TRACES_SAMPLE_RATE="${rate}"`,
      );

      expect(() => load()).toThrow(/APP_REACT_SENTRY_TRACES_SAMPLE_RATE/);
    },
  );

  it('sets GIT_COMMIT to the commit checked out in envDir', () => {
    writeEnvFile(VALID_ENV_FILE);
    const git = (...args: string[]) =>
      execFileSync('git', args, { cwd: envDir, encoding: 'utf8' }).trim();
    git('init', '-q');
    git(
      '-c',
      'user.name=test',
      '-c',
      'user.email=test@example.com',
      '-c',
      'commit.gpgsign=false',
      'commit',
      '-q',
      '--allow-empty',
      '-m',
      'test',
    );

    expect(load().GIT_COMMIT).toBe(git('rev-parse', 'HEAD'));
  });

  it('leaves GIT_COMMIT unset outside a git checkout', () => {
    writeEnvFile(VALID_ENV_FILE);

    expect(load().GIT_COMMIT).toBeUndefined();
  });

  it('throws when an APP_REACT_* variable is not in the schema', () => {
    writeEnvFile(`${VALID_ENV_FILE}\nAPP_REACT_TYPO="x"`);

    expect(() => load()).toThrow(/APP_REACT_TYPO/);
  });

  it('throws when BUNDLER is unknown', () => {
    writeEnvFile(VALID_ENV_FILE);

    expect(() =>
      load({
        customEnvVars: {
          BUNDLER: 'app-webpack',
          MODE: 'production',
          PROD: true,
        },
      }),
    ).toThrow(/BUNDLER/);
  });

  it('throws naming PROD when the bundler does not set it', () => {
    writeEnvFile(VALID_ENV_FILE);

    expect(() =>
      load({ customEnvVars: { BUNDLER: 'web-vite', MODE: 'production' } }),
    ).toThrow(/PROD/);
  });

  it('ignores variables without the prefix', () => {
    writeEnvFile(`${VALID_ENV_FILE}\nOTHER="x"`);

    expect(load()).not.toHaveProperty('OTHER');
  });
});

describe('loadEnvironmentVariables with BUILD_PROFILE', () => {
  beforeEach(() => {
    writeEnvFile(VALID_ENV_FILE);
    writeEnvFile('APP_REACT_ENV_FILE=".env.local"', '.env.local');
    writeEnvFile('APP_REACT_ENV_FILE=".env.staging"', '.env.staging');
    writeEnvFile('APP_REACT_GUARD_ON="true"', '.env.staging.local');
    writeEnvFile('APP_REACT_GUARD_OFF="true"', '.env.profile.features');
  });

  it('loads the .local files and not .env.profile.features without a profile', () => {
    const variables = load();

    expect(variables.APP_REACT_ENV_FILE).toBe('.env.staging');
    expect(variables.APP_REACT_GUARD_ON).toBe('true');
    expect(variables.APP_REACT_GUARD_OFF).toBeUndefined();
  });

  it('treats an empty BUILD_PROFILE as unset', () => {
    process.env.BUILD_PROFILE = '';

    expect(load().APP_REACT_GUARD_ON).toBe('true');
  });

  it('loads .env and .env.<environment> only on bare', () => {
    process.env.BUILD_PROFILE = 'bare';
    writeEnvFile('APP_REACT_TITLE="Local title"', '.env.local');

    const variables = load();

    expect(variables.APP_REACT_TITLE).toBe('Test App');
    expect(variables.APP_REACT_ENV_FILE).toBe('.env.staging');
    expect(variables.APP_REACT_GUARD_ON).toBeUndefined();
    expect(variables.APP_REACT_GUARD_OFF).toBeUndefined();
  });

  it('adds .env.profile.features on features, still without the .local files', () => {
    process.env.BUILD_PROFILE = 'features';

    const variables = load();

    expect(variables.APP_REACT_GUARD_OFF).toBe('true');
    expect(variables.APP_REACT_GUARD_ON).toBeUndefined();
  });

  it('loads .env.profile.bare on bare when a repo adds one', () => {
    process.env.BUILD_PROFILE = 'bare';
    writeEnvFile('APP_REACT_ENV_FILE=".env.profile.bare"', '.env.profile.bare');

    const variables = load();

    expect(variables.APP_REACT_ENV_FILE).toBe('.env.profile.bare');
    expect(variables.APP_REACT_GUARD_OFF).toBeUndefined();
  });

  it('lets a shell variable win over .env.profile.features', () => {
    process.env.BUILD_PROFILE = 'features';
    process.env.APP_REACT_GUARD_OFF = '';

    expect(() => load()).toThrow(/APP_REACT_GUARD_OFF/);
  });

  it('throws naming the profiles when BUILD_PROFILE is unknown', () => {
    process.env.BUILD_PROFILE = 'full';

    expect(() => load()).toThrow(
      /Unknown BUILD_PROFILE "full": use bare or features/,
    );
  });
});

describe('loadEnvironmentVariables with .env.profile', () => {
  const PLACEHOLDER = 'https://rpc.example.test/devnet';

  beforeEach(() => {
    writeEnvFile(VALID_ENV_FILE);
    writeEnvFile(`APP_REACT_RPC_URL_DEVNET="${PLACEHOLDER}"`, '.env.profile');
  });

  it('loads .env.profile on bare', () => {
    process.env.BUILD_PROFILE = 'bare';

    expect(load().APP_REACT_RPC_URL_DEVNET).toBe(PLACEHOLDER);
  });

  it('loads .env.profile on features', () => {
    process.env.BUILD_PROFILE = 'features';

    expect(load().APP_REACT_RPC_URL_DEVNET).toBe(PLACEHOLDER);
  });

  it('skips .env.profile without a profile', () => {
    expect(load().APP_REACT_RPC_URL_DEVNET).toBe('mock');
  });

  it('lets .env.profile.features beat .env.profile', () => {
    process.env.BUILD_PROFILE = 'features';
    writeEnvFile('APP_REACT_RPC_URL_DEVNET="mock"', '.env.profile.features');

    expect(load().APP_REACT_RPC_URL_DEVNET).toBe('mock');
  });

  it('lets a shell variable win over .env.profile', () => {
    process.env.BUILD_PROFILE = 'bare';
    process.env.APP_REACT_RPC_URL_DEVNET = 'mock';

    expect(load().APP_REACT_RPC_URL_DEVNET).toBe('mock');
  });

  it('lets .env.profile beat .env.dev-server on a profile dev server', () => {
    process.env.BUILD_PROFILE = 'bare';
    writeEnvFile('APP_REACT_RPC_URL_DEVNET="mock"', '.env.dev-server');

    expect(load({ devServer: true }).APP_REACT_RPC_URL_DEVNET).toBe(
      PLACEHOLDER,
    );
  });
});

describe('readEnvFiles', () => {
  beforeEach(() => {
    writeEnvFile(`${VALID_ENV_FILE}\nOTHER="x"`);
    writeEnvFile('APP_REACT_ENV_FILE=".env.staging"', '.env.staging');
    writeEnvFile('APP_REACT_TITLE="Local title"', '.env.staging.local');
    writeEnvFile(
      'APP_REACT_RPC_URL_DEVNET="https://rpc.example.test/devnet"',
      '.env.profile',
    );
    writeEnvFile('APP_REACT_GUARD_OFF="true"', '.env.profile.features');
  });

  function read(profile: 'bare' | 'features' | undefined) {
    return readEnvFiles({
      envDir,
      buildEnvironment: 'staging',
      devServer: false,
      profile,
    });
  }

  // loadEnvironmentVariables writes the raw file values into process.env, so
  // after it runs, process.env's APP_REACT_* keys are what readEnvFiles must
  // return.
  it.each([undefined, 'bare', 'features'] as const)(
    'returns the raw values loadEnvironmentVariables loads, on profile %s',
    (profile) => {
      if (profile) process.env.BUILD_PROFILE = profile;
      process.env.APP_REACT_VERSION = '9.9.9';

      const values = read(profile);
      load();

      expect(values).toEqual(
        Object.fromEntries(
          Object.entries(process.env).filter(([key]) =>
            key.startsWith('APP_REACT'),
          ),
        ),
      );
      expect(values.APP_REACT_VERSION).toBe('9.9.9');
    },
  );

  it('leaves process.env unchanged', () => {
    const before = { ...process.env };

    read('features');

    expect(process.env).toEqual(before);
  });

  it('returns only APP_REACT_* keys', () => {
    expect(read('bare')).not.toHaveProperty('OTHER');
  });
});

describe('loadEnvironmentVariables for the dev server', () => {
  beforeEach(() => {
    writeEnvFile(VALID_ENV_FILE);
    writeEnvFile('APP_REACT_ENV_FILE=".env.staging"', '.env.staging');
    writeEnvFile('APP_REACT_TITLE="Stage local title"', '.env.staging.local');
    writeEnvFile(
      'APP_REACT_ENV_FILE=".env.dev-server"\nAPP_REACT_TITLE="Dev server title"',
      '.env.dev-server',
    );
    writeEnvFile('APP_REACT_GUARD_ON="true"', '.env.dev-server.local');
  });

  it('loads .env.dev-server and its .local twin for the dev server', () => {
    const variables = load({ devServer: true });

    expect(variables.APP_REACT_ENV_FILE).toBe('.env.dev-server');
    expect(variables.APP_REACT_GUARD_ON).toBe('true');
  });

  it("lets .env.dev-server beat the stage's .local file", () => {
    expect(load({ devServer: true }).APP_REACT_TITLE).toBe('Dev server title');
  });

  it('lets .env.dev-server.local beat .env.dev-server', () => {
    writeEnvFile(
      'APP_REACT_ENV_FILE=".env.dev-server.local"',
      '.env.dev-server.local',
    );

    expect(load({ devServer: true }).APP_REACT_ENV_FILE).toBe(
      '.env.dev-server.local',
    );
  });

  it('loads neither .env.dev-server nor its twin for a build', () => {
    const variables = load({ devServer: false });

    expect(variables.APP_REACT_ENV_FILE).toBe('.env.staging');
    expect(variables.APP_REACT_TITLE).toBe('Stage local title');
    expect(variables.APP_REACT_GUARD_ON).toBeUndefined();
  });

  it('loads .env.dev-server but not its twin on a profile', () => {
    process.env.BUILD_PROFILE = 'bare';

    const variables = load({ devServer: true });

    expect(variables.APP_REACT_ENV_FILE).toBe('.env.dev-server');
    expect(variables.APP_REACT_GUARD_ON).toBeUndefined();
  });

  it('lets .env.profile.features beat .env.dev-server on the features profile', () => {
    process.env.BUILD_PROFILE = 'features';
    writeEnvFile(
      'APP_REACT_ENV_FILE=".env.profile.features"',
      '.env.profile.features',
    );

    expect(load({ devServer: true }).APP_REACT_ENV_FILE).toBe(
      '.env.profile.features',
    );
  });
});

describe('defineEnvironmentVariables', () => {
  const values = {
    BUILD_ENVIRONMENT: 'staging',
    BUNDLER: 'web-esbuild',
    MODE: 'production',
    PROD: false,
    APP_REACT_ENV_FILE: '.env',
    APP_REACT_TITLE: 'Test "App"',
    APP_REACT_VERSION: '1.2.3',
    APP_REACT_RPC_URL_DEVNET: 'mock',
    APP_REACT_RPC_URL_TESTNET: 'https://api.testnet.solana.com',
    APP_REACT_GUARD_ON: 'true',
    APP_REACT_SENTRY_TRACES_SAMPLE_RATE: 0.1,
  } as const;

  it('defines each import.meta.env key as its value in code form', () => {
    expect(defineEnvironmentVariables(values)).toEqual({
      'import.meta.env.BUILD_ENVIRONMENT': '"staging"',
      'import.meta.env.BUNDLER': '"web-esbuild"',
      'import.meta.env.MODE': '"production"',
      'import.meta.env.PROD': 'false',
      'import.meta.env.APP_REACT_ENV_FILE': '".env"',
      'import.meta.env.APP_REACT_TITLE': '"Test \\"App\\""',
      'import.meta.env.APP_REACT_VERSION': '"1.2.3"',
      'import.meta.env.APP_REACT_GUARD_ON': '"true"',
      'import.meta.env.APP_REACT_GUARD_OFF': 'undefined',
      'import.meta.env.APP_REACT_RPC_URL_DEVNET': '"mock"',
      'import.meta.env.APP_REACT_RPC_URL_TESTNET':
        '"https://api.testnet.solana.com"',
      'import.meta.env.APP_REACT_RPC_URL_MAINNET': 'undefined',
      'import.meta.env.APP_REACT_RPC_SUBSCRIPTIONS_URL_MAINNET': 'undefined',
      'import.meta.env.APP_REACT_SENTRY_DSN': 'undefined',
      'import.meta.env.APP_REACT_SENTRY_TRACES_SAMPLE_RATE': '0.1',
      'import.meta.env.GIT_COMMIT': 'undefined',
    });
  });

  it('defines a schema key without a value as undefined', () => {
    expect(defineEnvironmentVariables(values)).toHaveProperty(
      ['import.meta.env.APP_REACT_GUARD_OFF'],
      'undefined',
    );
  });
});
