import fs from 'node:fs/promises';
import tailwindcss from '@tailwindcss/postcss';
import type { Plugin } from 'esbuild';
import postcss, { type Message } from 'postcss';

/**
 * Runs Tailwind on every CSS file esbuild loads, and tells esbuild which files
 * each stylesheet pulls in, so the dev server rebuilds when
 * `@repo/ui/theme.css` changes. Tailwind has no official esbuild plugin, and
 * `esbuild-plugin-tailwindcss` does not report those files.
 * docs/template/decisions/T0046-tailwind-and-shadcn-in-ui.md
 */
export function tailwindPlugin(): Plugin {
  return {
    name: 'tailwindcss',
    setup(build) {
      build.onLoad({ filter: /\.css$/ }, async ({ path }) => {
        // Tailwind adds the files to this list even when it then fails. PostCSS
        // returns the list only on success, so keep hold of it from the start:
        // without it, fixing a broken theme.css would not rebuild.
        let messages: Message[] = [];
        const keepMessages = {
          postcssPlugin: 'keep-messages',
          Once(_root: unknown, { result }: { result: postcss.Result }) {
            messages = result.messages;
          },
        };
        const watchFiles = () => [
          path,
          ...messages
            .filter((message) => message.type === 'dependency')
            .map((message) => String(message.file)),
        ];

        try {
          const { css } = await postcss([keepMessages, tailwindcss()]).process(
            await fs.readFile(path, 'utf8'),
            { from: path },
          );
          return { contents: css, loader: 'css', watchFiles: watchFiles() };
        } catch (error) {
          return {
            errors: [
              { text: error instanceof Error ? error.message : String(error) },
            ],
            watchFiles: watchFiles(),
          };
        }
      });
    },
  };
}
