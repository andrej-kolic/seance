import { expect, test } from '../fixtures/app-target';

test('keeps the username set on the settings page after a reload', async ({
  page,
}) => {
  await page.goto('/settings');
  const username = page
    .getByTestId('settings-page')
    .getByRole('textbox', { name: 'Username' });

  await username.fill('Ana');
  await page.reload();

  await expect(username).toHaveValue('Ana');
});
