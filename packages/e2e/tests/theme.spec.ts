import { expect, test } from '../fixtures/app-target';

test('starts dark, and keeps the light theme after a reload without drawing the dark one', async ({
  page,
}) => {
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).toHaveClass('dark');

  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await expect(html).not.toHaveClass('dark');

  // Without the app's own scripts, only theme.js can set the theme, so this
  // fails when the theme waits for the app to start.
  await page.route('**/assets/*.js', (route) => route.abort());
  await page.reload();

  await expect(html).not.toHaveClass('dark');
});
