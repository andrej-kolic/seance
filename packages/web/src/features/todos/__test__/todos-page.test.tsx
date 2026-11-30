import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { resetTodos } from '@repo/core/mocks/handlers';
import { createServer } from '@repo/core/mocks/node';
import { renderAt } from '../../../app/__test__/render-at';
import { apiBaseUrl } from '../../../config/api';

const server = createServer(apiBaseUrl);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => resetTodos());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

async function findTodoTitles() {
  const page = await screen.findByRole('region', { name: 'Todos' });
  return within(page)
    .getAllByRole('checkbox')
    .map((checkbox) => checkbox.parentElement?.textContent);
}

function addTodo(title: string) {
  fireEvent.change(screen.getByRole('textbox', { name: 'New todo' }), {
    target: { value: title },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
}

describe('/todos', () => {
  it('listsSampleTodos_whenOpened', async () => {
    renderAt('/todos');

    expect(await findTodoTitles()).toEqual([
      'Buy milk',
      'Water the plants',
      'Call the bank',
    ]);
  });

  it('showsNewTodoAndClearsInput_whenAdded', async () => {
    renderAt('/todos');
    await findTodoTitles();
    const input = screen.getByRole('textbox', { name: 'New todo' });

    addTodo('Pay rent');

    expect(
      await screen.findByRole('checkbox', { name: 'Pay rent' }),
    ).toBeInTheDocument();
    // the form resets when the add finishes, a moment after the new list shows
    await waitFor(() => expect(input).toHaveValue(''));
  });

  it('showsErrorScreen_whenAddFails', async () => {
    server.use(
      http.post(
        `${apiBaseUrl}/todos`,
        () => new HttpResponse(null, { status: 500 }),
        { once: true },
      ),
    );
    renderAt('/todos');
    await findTodoTitles();

    addTodo('Pay rent');

    expect(await screen.findByTestId('route-error')).toBeInTheDocument();
  });

  it('showsErrorScreen_whenRefetchFailsAfterAdd', async () => {
    renderAt('/todos');
    await findTodoTitles();
    server.use(
      http.get(
        `${apiBaseUrl}/todos`,
        () => new HttpResponse(null, { status: 500 }),
        { once: true },
      ),
    );

    addTodo('Pay rent');

    expect(await screen.findByTestId('route-error')).toBeInTheDocument();
  });

  it('showsTodos_whenTryAgainClickedAfterFailedLoad', async () => {
    server.use(
      http.get(
        `${apiBaseUrl}/todos`,
        () => new HttpResponse(null, { status: 500 }),
        { once: true },
      ),
    );
    renderAt('/todos');

    const error = await screen.findByTestId('route-error');
    fireEvent.click(within(error).getByRole('button', { name: 'Try again' }));

    expect(
      await screen.findByRole('checkbox', { name: 'Buy milk' }),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('route-error')).not.toBeInTheDocument();
  });
});
