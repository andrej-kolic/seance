import { expect, test } from '../fixtures/app-target';
import { TodosPage } from '../pages/todos.page'; // demo: the todos feature

// These tests check the fake API built into the app. They run only with
// `APP_REACT_API_URL=mock pnpm e2e`.
test(
  'starts the service worker of the mock inside the app',
  { tag: '@in-app-mock' },
  async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('home-page')).toBeVisible();

    await expect
      .poll(() =>
        page.evaluate(
          async () => (await navigator.serviceWorker.getRegistrations()).length,
        ),
      )
      .toBe(1);
  },
);

// demo: the todos feature
test(
  'shows the 3 sample todos from the mock inside the app',
  { tag: '@in-app-mock' },
  async ({ page }) => {
    const todos = new TodosPage(page);
    await todos.goto();

    await expect(todos.titles).toHaveText([
      'Buy milk',
      'Water the plants',
      'Call the bank',
    ]);
  },
);
