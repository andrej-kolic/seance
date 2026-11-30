/**
 * Todo page (`/todos`): the page is in `features/todos/`, and importing it only
 * here keeps it in its own file.
 */

import { createLazyFileRoute } from '@tanstack/react-router';
import { TodosPage } from '../features/todos/TodosPage';

export const Route = createLazyFileRoute('/todos')({
  component: TodosPage,
});
