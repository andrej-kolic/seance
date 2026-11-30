# Remove the demos

The starter ships two demo features: the todo app (`/todos`) and the showcase (`/showcase`), with its asset, error and scroller pages. Each lives in its own folders, and every line outside them that a demo needs is marked `demo:`. Why: [0023](decisions/0023-feature-folders-in-web.md).

1. Delete the demo folders and route files:

   ```bash
   rm -r packages/web/src/features/todos packages/web/src/features/showcase \
     packages/web/src/routes/showcase packages/web/src/routes/todos.tsx \
     packages/web/src/routes/todos.lazy.tsx packages/core/src/todos \
     packages/web/public/readme.txt packages/web/public/images/image-file.svg
   ```

2. Find the marked lines:

   ```bash
   git grep -nE 'demo: the (todos|showcase)'
   ```

   - A file whose first line is `// demo: the … feature, whole file`: delete the file.
   - A mark on a line of its own: delete it and the element or block right below it.
   - Any other line with the mark, such as an import or a table row: delete the line.

   Other `// demo:` lines, such as the lint warning examples in each app's `index.tsx`, don't belong to these features; delete them whenever you like.

3. Regenerate the route tree and format:

   ```bash
   pnpm --filter @repo/web generate:routes
   pnpm format:code
   ```

4. Fix what the checks report, and run them until they pass:

   ```bash
   pnpm check:type
   pnpm check:unused   # for example @msw/data in packages/core/package.json, once no feature has mocks
   pnpm check:links    # links in docs/template/ to the deleted files
   pnpm lint && pnpm test && pnpm e2e
   pnpm check:page-split   # page entries for the deleted routes
   ```

Removing the showcase also removes the E2E tests of the route error and app error screens, and the smoke test's check that a two-level-deep page loads its assets. Add tests like them for your own pages.
