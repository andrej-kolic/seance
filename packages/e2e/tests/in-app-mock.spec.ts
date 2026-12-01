import { expect, test } from '../fixtures/app-target';
import { WalletPage } from '../pages/wallet.page';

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

test(
  'shows the sample balance from the mock inside the app',
  { tag: '@in-app-mock' },
  async ({ page }) => {
    const wallet = new WalletPage(page);
    await wallet.addFakeWallet();
    await wallet.goto();

    await wallet.connect();

    await expect(wallet.balance('1.5 SOL (devnet)')).toBeVisible();
  },
);
