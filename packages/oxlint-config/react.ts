import { defineConfig } from 'oxlint';
import base from './base.ts';

// No rule checks component size or where a component or hook goes: an agent
// rule says where React code goes.
// docs/template/decisions/T0034-component-architecture-by-agent-rule.md
/**
 * Shared oxlint config for React packages: the base config plus React and
 * accessibility rules.
 */
export default defineConfig({
  ...base,
  plugins: [...(base.plugins ?? []), 'react', 'jsx-a11y'],
  rules: {
    ...base.rules,
    'react/react-in-jsx-scope': 'off',
    'react/rules-of-hooks': 'error',
    'react/only-export-components': ['error', { allowConstantExport: true }],
    'no-restricted-imports': [
      'error',
      {
        paths: [
          {
            name: 'react',
            importNames: ['forwardRef', 'useContext'],
            message: 'React 19: pass ref as a prop; read context with use().',
          },
        ],
      },
    ],
  },
});
