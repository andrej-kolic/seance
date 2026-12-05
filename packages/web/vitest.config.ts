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
        // jsdom tests load @solana packages' browser builds, as the app does:
        // the wallet plugin's Node build never finds wallets, as on a server,
        // and Kit's passes jsdom's AbortSignal to Node's `setMaxListeners`,
        // which throws once a send subscribes to its confirmation.
        resolve: { conditions: ['browser'] },
        test: {
          name: 'jsdom',
          server: { deps: { inline: [/@solana\//] } },
          environment: 'jsdom',
          // Absolute, because MSW's Node server only matches absolute URLs;
          // tests answer them with the server in test/rpc-server.ts.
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
