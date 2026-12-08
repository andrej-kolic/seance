import { defineConfig } from 'oxlint';
import base from '@repo/oxlint-config/base';

const message =
  'commons runs in every client core serves, Node and React Native included.';

export default defineConfig({
  ...base,
  rules: {
    ...base.rules,
    // Worker globals the tsconfig's webworker lib allows, which Node or React
    // Native lack. The same list as packages/core/oxlint.config.ts.
    'no-restricted-globals': [
      'error',
      { name: 'self', message },
      { name: 'caches', message },
      { name: 'postMessage', message },
      { name: 'indexedDB', message },
    ],
  },
});
