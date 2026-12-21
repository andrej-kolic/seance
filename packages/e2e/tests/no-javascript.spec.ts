import { expect, test } from '../fixtures/app-target';

// Many agents and link checkers fetch the page without running its scripts.
test.use({ javaScriptEnabled: false });

test('pointsToTheSourceAndServesLlmsTxt_whenJavaScriptIsOff', async ({
  page,
}) => {
  await page.goto('/');

  await expect(
    page.getByRole('link', { name: 'source on GitHub' }),
  ).toHaveAttribute('href', 'https://github.com/andrej-kolic/seance');

  const llmsLink = page.getByRole('link', { name: 'llms.txt' });
  await expect(llmsLink).toHaveAttribute('href', '/llms.txt');

  // A missing file would be answered with the app's index.html.
  const response = await page.request.get('/llms.txt');
  expect(response.headers()['content-type']).toMatch(/^text\/plain/);
  expect(await response.text()).toMatch(/^# Séance/);
});
