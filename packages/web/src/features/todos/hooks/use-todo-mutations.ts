import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  createTodo,
  deleteTodo,
  toggleDone,
  updateTodo,
  type Todo,
} from '@repo/core';
import { apiBaseUrl } from '../../../config/api';
import { todosQueryOptions } from '../queries';

/**
 * Adds, checks off and deletes todos through the todo API. Each
 * `mutateAsync` resolves only once the refetched list has arrived, and rejects
 * when the change or that refetch fails.
 */
export function useTodoMutations() {
  const queryClient = useQueryClient();
  // Returned from onSuccess, so mutateAsync waits for the refetch.
  // throwOnError: invalidateQueries swallows a failed refetch otherwise, and
  // the page would keep the old list with no error. Not onSettled: a failed
  // change would wait out the refetch's retries before rejecting.
  const refetchTodos = () =>
    queryClient.invalidateQueries(
      { queryKey: todosQueryOptions.queryKey },
      { throwOnError: true },
    );

  const add = useMutation({
    mutationFn: (title: string) => createTodo(apiBaseUrl, title),
    onSuccess: refetchTodos,
  });
  const toggle = useMutation({
    mutationFn: (todo: Todo) => updateTodo(apiBaseUrl, toggleDone(todo)),
    onSuccess: refetchTodos,
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteTodo(apiBaseUrl, id),
    onSuccess: refetchTodos,
  });

  return { add, toggle, remove };
}
