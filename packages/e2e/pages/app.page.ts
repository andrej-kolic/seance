/**
 * Shared helper for the E2E tests that open the app's pages: the layout, the
 * home page and the about page.
 *
 * It knows how to find the pages' parts (main, header, error screens) and how
 * to do what a test needs (open a page, follow a menu link, click "Try again",
 * switch the tab away), so each test calls `appPage.openAboutByLink()` instead
 * of repeating how to find that link.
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
  readonly homePage: Locator;
  readonly aboutPage: Locator;
  readonly routeError: Locator;
  readonly appError: Locator;
  readonly notFound: Locator;

  constructor(page: Page) {
    this.page = page;
    this.main = page.locator('main');
    this.header = page.getByTestId('app-header');
    this.homePage = page.getByTestId('home-page');
    this.aboutPage = page.getByTestId('about-page');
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
  }

  async openAboutByLink(): Promise<void> {
    await this.page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'About' })
      .click();
  }

  /**
   * Checks that each way the app loads an asset worked on the current page: the
   * header logo (imported in code) has decoded, and the page background (a CSS
   * `url()`) and the favicon (a public file) are served as images, not as the
   * app's index.html fallback.
   */
  async expectAssetsLoaded(): Promise<void> {
    const logo = this.header.getByRole('img', { name: 'Logo' });
    await expect
      .poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);

    const urls = await this.page.evaluate(() => ({
      background: /url\("?([^")]+)"?\)/.exec(
        getComputedStyle(document.body).backgroundImage,
      )?.[1],
      favicon:
        document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.href,
    }));
    for (const url of [urls.background, urls.favicon]) {
      expect(url, 'asset URL').toBeTruthy();
      const response = await this.page.request.get(url ?? '');
      expect(response.headers()['content-type'], url).toMatch(/^image\//);
    }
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
