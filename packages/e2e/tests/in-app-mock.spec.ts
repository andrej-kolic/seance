import { expect, test } from '../fixtures/app-target';
import { DashboardPage } from '../pages/dashboard.page';

// These tests check the fake RPC built into the app. They run only with
// `APP_REACT_RPC_URL_DEVNET=mock APP_REACT_RPC_URL_TESTNET=mock pnpm e2e`.
// They connect the Demo wallet that build lists, so they add no fake wallet:
// one of their own would show a second "Connect Demo wallet" button.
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

test(
  'shows the sample balance from the mock inside the app',
  { tag: '@in-app-mock' },
  async ({ page }) => {
    const wallet = new DashboardPage(page);
    await wallet.goto();

    await wallet.connect();

    await expect(wallet.balance('1.5 SOL (devnet)')).toBeVisible();
    await wallet.pickNetwork('testnet');
    await expect(wallet.balance('1.5 SOL (testnet)')).toBeVisible();
  },
);

test(
  'sends SOL through the mock inside the app',
  { tag: '@in-app-mock' },
  async ({ page }) => {
    const wallet = new DashboardPage(page);
    await wallet.goto();
    await wallet.connect();
    await expect(wallet.balance('1.5 SOL (devnet)')).toBeVisible();

    await wallet.fillTransfer(
      'GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp',
      '0.25',
    );
    await wallet.send();

    await expect(wallet.sending.getByRole('link')).toBeVisible();
    await expect(wallet.balance('1.249995 SOL (devnet)')).toBeVisible();
  },
);
