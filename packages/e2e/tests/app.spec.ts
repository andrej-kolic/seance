import { environmentSchema } from '@repo/client-types/env-schema';
import { expect, test } from '../fixtures/app-target';
import { AppPage } from '../pages/app.page';
import { ShowcasePage } from '../pages/showcase.page'; // demo: the showcase feature

test.describe('app smoke', () => {
  // @smoke: CI runs only this test on the dev servers.
  test(
    'loads the home page and other pages with no console errors',
    { tag: '@smoke' },
    async ({ page, appTarget }) => {
      const appPage = new AppPage(page);
      const consoleErrors = appPage.trackConsoleErrors();

      const response = await appPage.goto();
      expect(response?.status()).toBeLessThan(500);
      appPage.expectOnOrigin(appTarget.url);
      await appPage.expectRegisteredRegionsVisible();

      await appPage.openAboutByLink();
      await expect(appPage.aboutPage).toBeVisible();
      expect(new URL(page.url()).pathname).toBe('/about');

      // demo: the showcase feature
      {
        const showcase = new ShowcasePage(page);
        const deepLink = await showcase.gotoAssetImports();
        expect(deepLink?.status()).toBeLessThan(500);
        await showcase.expectAssetsLoaded();
      }

      expect(consoleErrors).toEqual([]);
    },
  );

  test('shows the build version and environment in the header', async ({
    page,
  }) => {
    const appPage = new AppPage(page);
    await appPage.goto();

    // Format, not exact values: a TARGET_URL preview may be built from another
    // .env.
    const environments = environmentSchema.shape.BUILD_ENVIRONMENT.options;
    await expect(appPage.header).toContainText(
      new RegExp(String.raw`v\d+\.\d+\.\d+\S* - (${environments.join('|')})`),
    );
  });

  test('shows the title from the page HTML in the header', async ({ page }) => {
    const appPage = new AppPage(page);
    await appPage.goto();

    // Both come from APP_REACT_TITLE; the tab title adds " :: <environment>".
    const [title = ''] = (await page.title()).split(' :: ');
    expect(title).not.toBe('');
    await expect(appPage.header).toContainText(title);
  });
});
