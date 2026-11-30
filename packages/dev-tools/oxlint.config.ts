/**
 * Lint settings for the dev tools: the shared base config, with `no-console`
 * off because the bins print to the terminal.
 *
 * Not the `cli` config: it also turns off `turbo/no-undeclared-env-vars`,
 * and `config/` reads `process.env`.
 */

import { defineConfig } from 'oxlint';
import base from '@repo/oxlint-config/base';

export default defineConfig({
  ...base,
  rules: {
    ...base.rules,
    'no-console': 'off',
  },
});
