/**
 * Layout of every page under `/docs`: the docs menu, with the open page next
 * to it.
 */

import { Outlet } from '@tanstack/react-router';
import { DocsNav } from './DocsNav';

export function DocsLayout() {
  return (
    <div className="flex flex-col gap-8 sm:flex-row">
      <DocsNav />
      <div className="min-w-0 flex-1">
        <Outlet />
      </div>
    </div>
  );
}
