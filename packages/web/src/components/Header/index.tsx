import type { ReactNode } from 'react';
import { buttonVariants } from '@repo/ui/shadcn/button';
import { Link } from '@tanstack/react-router';
import { Settings } from 'lucide-react';
import LogoIcon from './assets/flame.svg'; // TODO: report for bad path
import { MainNav } from '../MainNav';
import { ThemeSwitch } from '../ThemeSwitch';

interface HeaderProps {
  title: string;
  /** Shown after the theme button, such as the network dropdown. */
  children?: ReactNode;
}

/**
 * The bar at the top of every page: logo and title (one link to the
 * dashboard), page links, theme button, a gear button that opens the
 * settings page, `children`.
 */
export function Header({ title, children }: HeaderProps) {
  return (
    <header className="border-b" data-testid="app-header">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-8 gap-y-2 px-5 py-3">
        <Link
          to="/"
          className="flex items-center gap-2 text-lg font-semibold no-underline"
          activeOptions={{ exact: true }}
        >
          {/* empty alt: the title next to it already names the link */}
          <img className="size-8" alt="" src={LogoIcon} />
          {title}
        </Link>
        <MainNav />
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2 text-sm">
          <ThemeSwitch />
          <Link
            to="/settings"
            aria-label="Settings"
            className={buttonVariants({ variant: 'ghost', size: 'icon' })}
          >
            <Settings />
          </Link>
          {children}
        </div>
      </div>
    </header>
  );
}
