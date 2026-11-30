/**
 * TanStack Query options for the todo list: the `/todos` loader fills the
 * cache with them, `TodosPage` reads it and invalidates it after each change.
 */

import { queryOptions } from '@tanstack/react-query';
import { apiBaseUrl } from '../../config/api';

export const todosQueryOptions = queryOptions({
  queryKey: ['todos'],
  queryFn: async () => {
    // import(): a static import would put @repo/core and Zod in the scripts
    // every page loads first.
    const { getTodos } = await import('@repo/core');
    return getTodos(apiBaseUrl);
  },
});
