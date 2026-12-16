# Tailwind v4 and shadcn/ui in `@repo/ui` style every client

- Status: accepted
- Date: 2026-12-15

## Context

Styling was one plain CSS file per component and a token file with three variables, and there was no component library. A growing app needs both. They must work the same in all three bundler apps and in Storybook, and have a dark and a light theme.

## Decision

- Components are styled with Tailwind v4 classes that use the theme's color names.
- shadcn/ui components, on Base UI, are copied into `packages/ui/src/shadcn/` by the shadcn CLI. `@repo/ui` exports them; its own components, such as `Card`, are built from them.
- Files in `src/shadcn/` stay close to what the CLI writes. Lint rules that reject them are off for that folder only.
- `packages/ui/src/theme.css` holds the theme, from the shadcn/create preset `b1tfN9bH6`. `packages/web/src/styles.css` imports it, so the app has one Tailwind stylesheet.
- Each bundler runs Tailwind its own way: `@tailwindcss/vite` in web-vite and Storybook, `@tailwindcss/postcss` through `postcss-loader` in web-rspack, and through a small plugin of ours in web-esbuild (`config/tailwind-plugin.ts`).

## Rejected

- **Plain CSS per component**: every component, its states and its dark colors would be written by hand.
- **`esbuild-plugin-tailwindcss`**: it doesn't tell esbuild which files a stylesheet imports, so the dev server doesn't rebuild when `theme.css` changes.

## Consequences

- We own the component files: no dependency update changes them, so taking a fix from shadcn means running the CLI again and merging our edits.
- Builds are larger. The biggest one, on esbuild, went from 129 to 157 kB of JavaScript and from 2.9 to 7.1 kB of CSS (Brotli, 2026-12-15), and an English page also downloads a 43 kB font. The size limits were raised to fit.
- esbuild ships more JavaScript than the other two, partly because it keeps Base UI form code that the app never uses.
- Tailwind resets headings, links and lists to plain text, so each needs its own styles.
