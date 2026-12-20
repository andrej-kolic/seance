import { Link } from '@tanstack/react-router';

// TanStack Router sets data-status="active" on the link to the current page.
const linkClass =
  'text-muted-foreground no-underline hover:text-foreground data-[status=active]:text-foreground';

/**
 * Links to each docs page, shown next to all of them: a column on the left,
 * or a row above the page on a phone.
 */
export function DocsNav() {
  return (
    <nav
      className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium sm:w-36 sm:shrink-0 sm:flex-col"
      aria-label="Docs pages"
    >
      <Link to="/docs/architecture" className={linkClass}>
        Architecture
      </Link>
      <Link to="/docs/environments" className={linkClass}>
        Environments
      </Link>
      <Link to="/docs/template" className={linkClass}>
        Template
      </Link>
    </nav>
  );
}
