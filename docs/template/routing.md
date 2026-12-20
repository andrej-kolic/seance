# Add a route

Pages are [TanStack Router](https://tanstack.com/router) file-based routes in [`packages/web/src/routes/`](../../packages/web/src/routes/). The router CLI (`tsr`) turns that folder into `packages/web/src/routeTree.gen.ts`, which is committed; the bundler apps don't know routes exist. [T0015-file-based-routing](decisions/T0015-file-based-routing.md).

## Add a page

1. Create two files in `src/routes/`, and the page component in `src/pages/<page>/index.tsx`. The page builds itself from the parts features export, and holds the parts and tests only it uses; a feature has no pages. A page under a route folder such as `showcase/` or `docs/` gets a flat folder name, `pages/showcase-errors/`, not a nested one. [T0042-pages-built-from-feature-parts](decisions/T0042-pages-built-from-feature-parts.md), [T0034-component-architecture-by-agent-rule](decisions/T0034-component-architecture-by-agent-rule.md). The route file name is the path: `contact.tsx` is `/contact`, `showcase/asset-imports.tsx` is `/showcase/asset-imports`, `index.tsx` is `/`.

   ```tsx
   // contact.tsx: in the main bundle; route options only, no component
   import { createFileRoute } from '@tanstack/react-router';

   export const Route = createFileRoute('/contact')();
   ```

   ```tsx
   // contact.lazy.tsx: loads in its own file when the page opens
   import { createLazyFileRoute } from '@tanstack/react-router';
   import { ContactPage } from '../pages/contact';

   export const Route = createLazyFileRoute('/contact')({
     component: ContactPage,
   });
   ```

   ```tsx
   // pages/contact/index.tsx: imported only by contact.lazy.tsx
   export function ContactPage() {
     return (
       <section aria-label="Contact" data-testid="contact-page">
         <h1>Contact</h1>
       </section>
     );
   }
   ```

2. Regenerate the route tree. `pnpm dev:app` does it on every save; without the dev server, run:

   ```bash
   pnpm --filter @repo/web generate:routes
   ```

   Commit `routeTree.gen.ts` with the route. `Verify: Code` fails when the committed file differs from a fresh one.

3. Link to it with `<Link to="/contact">`; the menu is [`components/MainNav`](../../packages/web/src/components/MainNav/index.tsx). A reference page such as About goes under `docs/`, in the docs menu, [`DocsNav`](../../packages/web/src/pages/docs-layout/DocsNav/index.tsx). A link to a path that doesn't exist fails `pnpm check:type`.

4. Add the page's `data-testid` to `pages` in [`packages/web/src/tooling.ts`](../../packages/web/src/tooling.ts) and to the test ID registry: the [registry table](component-validation-contract.md#registry) in the template repo, `docs/test-ids.md` in a repo made from it. `pnpm check:page-split` then fails if the page's component ever lands in the main bundle.

## Share a layout between pages

A `route.tsx` and `route.lazy.tsx` pair in a route folder wraps every page in that folder; its component renders the open page with `<Outlet />`. Example: `routes/showcase/route.lazy.tsx` puts the showcase menu next to each `/showcase` page.

## What goes in which file

Automatic code splitting needs TanStack's bundler plugin, which this repo doesn't use, so each page is split by hand:

| File               | Holds                                                                                                               |
| ------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `contact.tsx`      | Anything needed before the page renders: `loader`, `beforeLoad`, `validateSearch`                                   |
| `contact.lazy.tsx` | Everything rendered: `component`, `errorComponent`, `pendingComponent`, `notFoundComponent`, imported from the page |

Never import from a `.lazy.tsx` file, or import a page component anywhere but its `.lazy.tsx` file: that pulls the page into the main bundle. In the page component, read the route's typed data with `getRouteApi`, not by importing `Route` from `contact.tsx`:

```tsx
import { getRouteApi } from '@tanstack/react-router';

const route = getRouteApi('/contact');
// inside the component:
const search = route.useSearch();
```

Server data is the exception: the loader fills TanStack Query's cache, and the page reads it with `useSuspenseQuery`, not `route.useLoaderData()`: [core.md](core.md#use-it-in-the-web-app).

## Errors and unknown paths

A page that throws shows [`RouteError`](../../packages/web/src/components/RouteError/index.tsx) in its place, with the header and menu still there; a route's own `errorComponent` replaces it. A path no route matches shows [`NotFound`](../../packages/web/src/components/NotFound/index.tsx). Only errors outside the router reach `AppErrorBoundary`.

## Serving deep links

Every dev server, preview server, Netlify and CloudFront serves `index.html` for a path with no file, so opening or reloading `/contact` works. Two limits:

- **The app must be served from the domain root.** Asset URLs are absolute (`/assets/…`), so `example.com/` works and `example.com/app/` doesn't. Public files in `packages/web/public/` need absolute paths too: `/images/pic.svg`, not `images/pic.svg`.
- **A path whose last part has a dot is a file on CloudFront.** `/users/jane.doe` gets a 404 there, not the app. Its rewrite function is in [`infra/aws/templates/cloudfront-site.yaml`](../../infra/aws/templates/cloudfront-site.yaml).
