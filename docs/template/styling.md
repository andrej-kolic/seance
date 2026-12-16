# Style the app

The app is styled with [Tailwind CSS v4](https://tailwindcss.com/docs) classes and [shadcn/ui](https://ui.shadcn.com/docs) components. shadcn is not a library you import: its CLI copies each component's source into [`packages/ui/src/shadcn/`](../../packages/ui/src/shadcn/), and you own the file from then on. Why: [T0046-tailwind-and-shadcn-in-ui](decisions/T0046-tailwind-and-shadcn-in-ui.md).

## Add a shadcn component

1. Copy it in, here the [dialog](https://ui.shadcn.com/docs/components/base/dialog):

   ```bash
   pnpm --filter @repo/ui exec shadcn add dialog
   pnpm format:code
   ```

   When it asks to overwrite a file you already have, such as `button.tsx`, answer no: yes replaces your version with shadcn's. Add `--dry-run` to see the files first.

2. Pin what it installed: the CLI writes `"^1.2.3"` in [`packages/ui/package.json`](../../packages/ui/package.json), and this repo uses exact versions. Remove the `^` and run `pnpm install`.

3. Export it from [`packages/ui/src/index.tsx`](../../packages/ui/src/index.tsx):

   ```tsx
   export { Dialog, DialogContent, DialogTrigger } from './shadcn/dialog';
   ```

4. Use it in any client:

   ```tsx
   import { Button } from '@repo/ui';

   <Button variant="outline" size="sm">
     Cancel
   </Button>;
   ```

5. Run `pnpm lint` and `pnpm check:size`. When a lint rule rejects the way shadcn writes its files, turn it off for `src/shadcn/` in [`packages/ui/oxlint.config.ts`](../../packages/ui/oxlint.config.ts) instead of rewriting the file. Over a size limit: [bundle-size.md](bundle-size.md#raise-a-limit).

A component of your own goes in `packages/ui/src/<Component>/index.tsx` and can be built from shadcn's, as [`Card`](../../packages/ui/src/Card/index.tsx) is.

## Style a component

Write Tailwind classes in `className`, with the theme's color names, never fixed colors: `bg-card` follows the dark and light themes, `bg-white` doesn't.

| Classes                                 | Use for                           |
| --------------------------------------- | --------------------------------- |
| `bg-background`, `text-foreground`      | The page and its text             |
| `bg-card`, `text-card-foreground`       | A raised box on the page          |
| `bg-primary`, `text-primary-foreground` | The main action                   |
| `bg-muted`, `text-muted-foreground`     | Quiet areas and secondary text    |
| `bg-destructive/10`, `text-destructive` | Deleting, errors                  |
| `border-border`, `border-input`         | Lines, and borders of form fields |

- **Join classes from a prop with `cn`**, so the caller's class wins: `cn('w-52', 'w-80')` gives `w-80`. Import it from the `cn` package, as `Card` does.
- **Write each class name in full.** Tailwind finds classes by reading the source as text, so `` `bg-${color}` `` gets no CSS.
- **Tailwind resets headings, links and lists to plain text.** [`packages/web/src/styles.css`](../../packages/web/src/styles.css) styles `h1` and `a` again for the whole app; give other elements their own classes.
- **A new package with Tailwind classes** needs `@source '.';` in a CSS file of its own that `packages/web/src/styles.css` imports. Tailwind skips `node_modules`, where workspace packages are linked.

## Change the theme

The colors, corner radius and font are CSS variables in [`packages/ui/src/theme.css`](../../packages/ui/src/theme.css): light values under `:root`, dark ones under `.dark`.

- **Change a color** in both blocks. `--primary` is what `bg-primary` and `text-primary` use.
- **Add a color** in both blocks, then name it in `@theme inline`. This makes `bg-success` and `text-success` work:

  ```css
  @theme inline {
    --color-success: var(--success);
  }
  :root {
    --success: oklch(0.6 0.15 150);
  }
  .dark {
    --success: oklch(0.7 0.15 150);
  }
  ```

- **Change the font** by installing another [Fontsource](https://fontsource.org) package in `packages/ui`, then changing its `@import` and `--font-sans` in `theme.css`. Update the Roboto file names in [`size-limit.ts`](../../packages/dev-tools/config/size-limit.ts) too. Don't load fonts from another site: the AWS deploy's `Content-Security-Policy` blocks them.

The current theme is the [shadcn/create](https://ui.shadcn.com/create?preset=b1tfN9bH6) preset `b1tfN9bH6`. `shadcn init` doesn't run in `packages/ui`, which has no framework, so copy the variables of another preset into `theme.css` by hand.

## Dark and light

The app starts dark. The header button and the settings page change `theme` in the [settings store](../../packages/core/src/settings/store.ts), which saves it in `localStorage`. The dark theme is on while `<html>` has the `dark` class, set in three places:

| Where                                                     | When                                                    |
| --------------------------------------------------------- | ------------------------------------------------------- |
| `class="dark"` in each bundler app's `index.html`         | The default                                             |
| [`public/theme.js`](../../packages/web/public/theme.js)   | Before the page draws: removes it when light is saved   |
| [`src/app/theme.ts`](../../packages/web/src/app/theme.ts) | When the app starts, and on every change of the setting |

For a style only the dark theme needs, use `dark:`, as in `dark:bg-input/30`.

To start light instead, remove `class="dark"` from the three `index.html` files, make `theme.js` add the class when dark is saved, and change the default in the settings store.

Storybook has its own switch, the theme menu in the toolbar. It also starts dark, set by `initialGlobals` in its [`preview.ts`](../../apps/ui-storybook/.storybook/preview.ts).
