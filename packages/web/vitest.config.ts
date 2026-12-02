import { configDefaults, defineConfig } from 'vitest/config';

// Tests named *.node.test.ts check web's own files from Node; every other test
// renders in jsdom.
const NODE_TESTS = '**/*.node.test.ts';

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
          // Absolute, because MSW's Node server only matches absolute URLs;
          // tests answer them with createServer from @repo/core/mocks/node.
          // No mainnet, as in a build without its address.
          env: {
            APP_REACT_RPC_URL_DEVNET: 'http://localhost/rpc/devnet',
            APP_REACT_RPC_URL_TESTNET: 'http://localhost/rpc/testnet',
          },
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
