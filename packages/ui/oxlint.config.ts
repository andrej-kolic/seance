import { defineConfig } from 'oxlint';
import react from '@repo/oxlint-config/react';

export default defineConfig({
  ...react,
  overrides: [
    ...(react.overrides ?? []),
    {
      // Files the shadcn CLI writes stay as it writes them, so an update is
      // not a hand merge. They export class variants beside the component
      // (`buttonVariants` in button.tsx), start with
      // `import * as React from 'react'`, and cast inline CSS variables:
      // `{ '--gap': spacing } as React.CSSProperties`.
      files: ['src/shadcn/**'],
      rules: {
        'react/only-export-components': 'off',
        'no-restricted-imports': 'off',
        'typescript/no-unsafe-type-assertion': 'off',
      },
    },
  ],
});
