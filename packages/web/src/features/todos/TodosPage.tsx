/**
 * Todo page (`/todos`): adds, checks off and deletes todos through the todo
 * API, and refetches the list after each change. Hides completed todos while
 * that setting is on.
 */

import React, { useActionState, useTransition } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import type { Todo } from '@repo/core';
import { useSettings } from '../../stores/settings';
import { todosQueryOptions } from './queries';
import { useTodoMutations } from './hooks/use-todo-mutations';

export function TodosPage(): React.JSX.Element {
  const { data: todos } = useSuspenseQuery(todosQueryOptions);
  const { add, toggle, remove } = useTodoMutations();
  const username = useSettings((state) => state.username);
  const hideCompleted = useSettings((state) => state.hideCompleted);
  const [isSaving, startSaving] = useTransition();

  const [, addTodo, isAdding] = useActionState(
    async (_previous: null, formData: FormData) => {
      const title = formData.get('title');
      if (typeof title === 'string' && title.trim()) {
        await add.mutateAsync(title.trim());
      }
      return null;
    },
    null,
  );

  // The buttons stay disabled until the refetched list arrives. A rejected
  // change throws inside the transition, so the route's error screen shows.
  function save(change: () => Promise<unknown>) {
    startSaving(async () => {
      await change();
    });
  }

  const shown = hideCompleted ? todos.filter((todo) => !todo.done) : todos;

  return (
    <section className="TodosPage" aria-label="Todos" data-testid="todos-page">
      <h1>{username ? `${username}'s todos` : 'My todos'}</h1>
      <form action={addTodo}>
        {/* pattern: a title of only spaces is refused like an empty one. */}
        <input name="title" aria-label="New todo" required pattern=".*\S.*" />
        <button type="submit" disabled={isAdding}>
          Add
        </button>
      </form>
      <ul>
        {shown.map((todo) => (
          <TodoItem
            key={todo.id}
            todo={todo}
            disabled={isSaving}
            onToggle={() => save(() => toggle.mutateAsync(todo))}
            onDelete={() => save(() => remove.mutateAsync(todo.id))}
          />
        ))}
      </ul>
    </section>
  );
}

type TodoItemProps = {
  todo: Todo;
  disabled: boolean;
  onToggle: () => void;
  onDelete: () => void;
};

function TodoItem({
  todo,
  disabled,
  onToggle,
  onDelete,
}: TodoItemProps): React.JSX.Element {
  return (
    <li>
      <label>
        <input
          type="checkbox"
          checked={todo.done}
          disabled={disabled}
          onChange={onToggle}
        />
        {todo.title}
      </label>
      <button
        type="button"
        disabled={disabled}
        onClick={onDelete}
        aria-label={`Delete ${todo.title}`}
      >
        Delete
      </button>
    </li>
  );
}
