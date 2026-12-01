import { configDefaults, defineConfig } from 'vitest/config';

// Tests named *.node.test.ts check web's own files from Node; every other test
// renders in jsdom.
const NODE_TESTS = '**/*.node.test.ts';
const API_URL = 'http://localhost/api';

export default defineConfig({
  test: {
    globals: true,
    coverage: {
      provider: 'v8',
    },
    projects: [
      {
        extends: true,
        // The wallet plugin's Node build never finds wallets, as on a server;
        // jsdom tests need its browser build.
        resolve: { conditions: ['browser'] },
        test: {
          name: 'jsdom',
          server: { deps: { inline: ['@solana/kit-plugin-wallet'] } },
          environment: 'jsdom',
          // absolute, because MSW's Node server only matches absolute URLs;
          // tests answer it with createServer from @repo/core/mocks/node
          env: { APP_REACT_API_URL: API_URL },
          setupFiles: ['./test/setup.ts'],
          exclude: [...configDefaults.exclude, NODE_TESTS],
        },
      },
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: [NODE_TESTS],
        },
      },
    ],
  },
});
