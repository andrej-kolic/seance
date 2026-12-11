import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'oxlint';

const require = createRequire(import.meta.url);

/** Shared oxlint config for TypeScript packages without React. */
export default defineConfig({
  plugins: ['typescript', 'unicorn', 'oxc', 'import'],
  // Absolute paths: the editor LSP resolves plugins from the workspace
  // folder, not from this package.
  jsPlugins: [
    require.resolve('eslint-plugin-turbo'),
    require.resolve('@stylistic/eslint-plugin'),
    fileURLToPath(new URL('repo-plugin.ts', import.meta.url)),
  ],
  categories: {
    correctness: 'error',
    suspicious: 'error',
  },
  ignorePatterns: ['turbo/'],
  rules: {
    // Type-safety rules oxlint files under "pedantic".
    'typescript/no-unsafe-argument': 'error',
    'typescript/no-unsafe-assignment': 'error',
    'typescript/no-unsafe-call': 'error',
    'typescript/no-unsafe-member-access': 'error',
    'typescript/no-unsafe-return': 'error',
    'typescript/no-misused-promises': 'error',
    'typescript/switch-exhaustiveness-check': 'error',
    'typescript/no-deprecated': 'error',
    'typescript/only-throw-error': 'error',
    'typescript/restrict-template-expressions': [
      'error',
      { allowNumber: true },
    ],
    // docs/template/decisions/T0045-interface-for-object-types.md
    'typescript/consistent-type-definitions': ['error', 'interface'],
    'repo/no-readonly-type-literal': 'error',
    // From typescript-eslint's strict and stylistic sets: the rules that found
    // nothing here, plus no-non-null-assertion and prefer-nullish-coalescing.
    // docs/template/decisions/T0044-strict-typescript-setup.md
    'typescript/no-explicit-any': 'error',
    'typescript/ban-ts-comment': 'error',
    'typescript/no-non-null-assertion': 'error',
    'typescript/no-unnecessary-type-assertion': 'error',
    'typescript/no-unnecessary-type-arguments': 'error',
    'typescript/no-unnecessary-template-expression': 'error',
    'typescript/no-unsafe-function-type': 'error',
    'typescript/no-dynamic-delete': 'error',
    'typescript/no-extraneous-class': 'error',
    'typescript/no-namespace': 'error',
    'typescript/array-type': 'error',
    'typescript/prefer-optional-chain': 'error',
    'typescript/prefer-includes': 'error',
    'typescript/prefer-for-of': 'error',
    'typescript/dot-notation': 'error',
    // Strings skipped: `Number(process.env.CHROME_DEBUG_PORT || 9222)` must
    // treat an empty variable as unset, and `??` would give Number('') = 0.
    'typescript/prefer-nullish-coalescing': [
      'error',
      { ignorePrimitives: { string: true } },
    ],
    'no-unused-vars': [
      'error',
      { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
    ],
    'no-console': 'error',
    // Suspicious rules that mostly flag correct code here: `_require` and
    // the `_` prefix for unused names, a function that ends in
    // `process.exit()`, and React handlers that capture nothing.
    'no-underscore-dangle': 'off',
    'typescript/consistent-return': 'off',
    'unicorn/consistent-function-scoping': 'off',
    'import/no-cycle': 'error',
    'import/no-unassigned-import': 'off',
    // Comment lines wrap at 80, like code. oxlint has no line-length rule:
    // https://github.com/oxc-project/oxc/issues/479
    // docs/template/decisions/T0024-comment-lines-wrap-at-80.md
    '@stylistic/max-len': [
      'error',
      {
        code: 1000,
        comments: 80,
        ignoreUrls: true,
        ignorePattern: String.raw`^\s*(//|/\*|\{/\*)\s*oxlint-(disable|enable)`,
      },
    ],
    // MODE and PROD are bundler constants, not shell variables, so they stay
    // out of turbo.json globalEnv.
    'turbo/no-undeclared-env-vars': ['error', { allowList: ['^(MODE|PROD)$'] }],
  },
  overrides: [
    {
      files: ['**/*.{test,spec}.{ts,tsx}'],
      plugins: ['vitest'],
      rules: {
        // Partial test doubles stand in for large library types.
        'typescript/no-unsafe-type-assertion': 'off',
      },
    },
  ],
});
