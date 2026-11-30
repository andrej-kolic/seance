// demo: the showcase feature, whole file
/**
 * Shared helper for the E2E tests of the showcase and its component pages:
 * finds their parts (cards, error screens) and does what a test needs (open a
 * page, click "Throw route error" or "Throw app error").
 */

import {
  expect,
  type Locator,
  type Page,
  type Response,
} from '@playwright/test';

export class ShowcasePage {
  readonly page: Page;
  readonly homePage: Locator;
  readonly showcasePage: Locator;
  readonly resourceCards: Locator;
  readonly scroller: Locator;
  readonly errorDemos: Locator;

  constructor(page: Page) {
    this.page = page;
    this.homePage = page.getByTestId('home-page');
    this.showcasePage = page.getByTestId('showcase-page');
    this.resourceCards = page.getByTestId('resource-cards');
    this.scroller = page.getByTestId('scroller');
    this.errorDemos = page.getByTestId('error-demos');
  }

  /**
   * Opens the asset imports page directly, two levels deep, as a deep link or
   * reload would.
   */
  gotoAssetImports(): Promise<Response | null> {
    return this.page.goto('/showcase/asset-imports');
  }

  gotoErrors(): Promise<Response | null> {
    return this.page.goto('/showcase/errors');
  }

  async openShowcaseFromHome(): Promise<void> {
    await this.homePage.getByRole('link', { name: 'showcase' }).click();
  }

  async openFromShowcase(name: string): Promise<void> {
    await this.showcasePage.getByRole('link', { name }).click();
  }

  /**
   * Checks that every way the asset imports page loads an asset worked: each
   * card image has decoded, and the public text file is served as itself, not
   * as the app's index.html fallback.
   */
  async expectAssetsLoaded(): Promise<void> {
    await expect(this.resourceCards).toBeVisible();
    const images = this.resourceCards.locator('img');
    await expect(images).not.toHaveCount(0);
    for (const image of await images.all()) {
      await expect
        .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBeGreaterThan(0);
    }
    const readmeHref = await this.resourceCards
      .getByRole('link', { name: 'Readme' })
      .getAttribute('href');
    const readme = await this.page.request.get(
      new URL(readmeHref ?? '', this.page.url()).href,
    );
    expect(readme.headers()['content-type']).toContain('text/plain');
  }

  async throwRouteError(): Promise<void> {
    await this.page.getByRole('button', { name: 'Throw route error' }).click();
  }

  async throwAppError(): Promise<void> {
    await this.page.getByRole('button', { name: 'Throw app error' }).click();
  }
}
