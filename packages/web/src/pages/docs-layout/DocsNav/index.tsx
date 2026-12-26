import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import { ExternalLink } from 'lucide-react';
import { STORYBOOK_URL } from '../../../config/links';

// TanStack Router sets data-status="active" on the link to the current page.
const linkClass =
  'text-muted-foreground no-underline hover:text-foreground data-[status=active]:text-foreground';

/**
 * Links to each docs page and to the published Storybook, shown next to every
 * docs page: a column on the left, or a row above the page on a phone.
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
      <a
        href={STORYBOOK_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(linkClass, 'inline-flex items-center gap-1.5')}
      >
        Storybook
        <ExternalLink aria-hidden="true" className="size-3.5" />
      </a>
    </nav>
  );
}
