/**
 * Shared helper for the E2E tests that open the app's pages: the layout, the
 * home page, the architecture page and the settings page.
 *
 * It knows how to find the pages' parts (main, header, footer, error screens)
 * and how to do what a test needs (open a page, follow a header link, click
 * "Try again", switch the tab away), so each test calls
 * `appPage.openSettingsByLink()` instead of repeating how to find that link.
 */

import {
  expect,
  type Locator,
  type Page,
  type Response,
} from '@playwright/test';

export class AppPage {
  readonly page: Page;
  readonly main: Locator;
  readonly header: Locator;
  readonly footer: Locator;
  readonly homePage: Locator;
  readonly homeTitle: Locator;
  readonly architecturePage: Locator;
  readonly settingsPage: Locator;
  readonly routeError: Locator;
  readonly appError: Locator;
  readonly notFound: Locator;

  constructor(page: Page) {
    this.page = page;
    this.main = page.locator('main');
    this.header = page.getByTestId('app-header');
    this.footer = page.getByTestId('app-footer');
    this.homePage = page.getByTestId('home-page');
    this.homeTitle = this.homePage.getByRole('heading', { level: 1 });
    this.architecturePage = page.getByTestId('architecture-page');
    this.settingsPage = page.getByTestId('settings-page');
    this.routeError = page.getByTestId('route-error');
    this.appError = page.getByTestId('app-error');
    this.notFound = page.getByTestId('not-found');
  }

  trackConsoleErrors(): string[] {
    const errors: string[] = [];
    this.page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });
    return errors;
  }

  goto(): Promise<Response | null> {
    return this.page.goto('/');
  }

  expectOnOrigin(appUrl: string): void {
    expect(this.page.url()).toBe(new URL('/', appUrl).href);
  }

  async expectRegisteredRegionsVisible(): Promise<void> {
    await expect(this.main).toBeVisible();
    await expect(this.header).toBeVisible();
    await expect(this.homePage).toBeVisible();
    await expect(this.footer).toBeVisible();
  }

  async openArchitectureByLink(): Promise<void> {
    await this.openFromMenu('Architecture');
  }

  async openSettingsByLink(): Promise<void> {
    await this.header.getByRole('link', { name: 'Settings' }).click();
  }

  private async openFromMenu(name: string): Promise<void> {
    await this.page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name })
      .click();
  }

  /**
   * Checks that each way the app loads an asset worked on the current page: the
   * header logo (imported in code) has decoded, the Roboto font (a CSS `url()`)
   * has loaded, and the favicon (a public file) is served as an image, not as
   * the app's index.html fallback.
   */
  async expectAssetsLoaded(): Promise<void> {
    const logo = this.header.locator('img').first();
    await expect
      .poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);

    const fontFaces = await this.page.evaluate(async () => {
      const faces = await document.fonts.load('16px "Roboto Variable"');
      return faces.length;
    });
    expect(fontFaces, 'loaded Roboto files').toBeGreaterThan(0);

    const favicon = await this.page
      .locator('link[rel="icon"]')
      .evaluate((link: HTMLLinkElement) => link.href);
    const response = await this.page.request.get(favicon);
    expect(response.headers()['content-type'], favicon).toMatch(/^image\//);
  }

  async tryAgain(): Promise<void> {
    await this.page.getByRole('button', { name: 'Try again' }).click();
  }

  /**
   * Waits until the browser has recorded the first click or key press, and
   * until code that waits for idle time, as web-vitals does, has seen it.
   * The browser records it only after the next paint, so hiding the page right
   * after a click loses it.
   */
  async waitForFirstInputRecorded(): Promise<void> {
    await this.page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          new PerformanceObserver((_list, observer) => {
            observer.disconnect();
            requestIdleCallback(() => resolve());
          }).observe({ type: 'first-input', buffered: true });
        }),
    );
  }

  /**
   * Acts as if the visitor switched tabs; headless Chromium never hides the
   * page by itself.
   */
  async hide(): Promise<void> {
    await this.page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'hidden',
      });
      document.dispatchEvent(new Event('visibilitychange'));
    });
  }
}
