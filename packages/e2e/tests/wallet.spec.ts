import { resetBalances } from '@repo/core/mocks/handlers';
import { http, HttpResponse } from 'msw';
import { expect, test } from '../fixtures/app-target';
import { FAKE_ACCOUNT } from '@repo/core/mocks/fake-wallet';
import { API_URL } from '../lib/api-url';
import { AppPage } from '../pages/app.page';
import { WalletPage } from '../pages/wallet.page';

test.describe('wallet', () => {
  test('asks to install Phantom when the browser has no wallet', async ({
    page,
  }) => {
    const wallet = new WalletPage(page);
    await wallet.goto();

    await expect(wallet.walletPage).toContainText('No Solana wallet found');
  });

  test('shows the address and balance once the wallet connects, and the connect button after disconnecting', async ({
    page,
  }) => {
    resetBalances({ [FAKE_ACCOUNT]: 2_250_000_000n });
    const wallet = new WalletPage(page);
    await wallet.addFakeWallet();
    await wallet.goto();

    await wallet.connect();
    await expect(wallet.address).toBeVisible();
    await expect(wallet.balance('2.25 SOL (devnet)')).toBeVisible();

    await wallet.disconnect();
    await expect(wallet.connectButton).toBeVisible();
    await expect(wallet.address).toBeHidden();
  });

  test('shows the route error screen when the balance fails to load and recovers on Try again', async ({
    page,
    network,
  }) => {
    network.use(
      http.post(API_URL, () => new HttpResponse(null, { status: 500 }), {
        once: true,
      }),
    );
    const app = new AppPage(page);
    const wallet = new WalletPage(page);
    await wallet.addFakeWallet();
    await wallet.goto();

    await wallet.connect();
    await expect(app.routeError).toContainText('Something went wrong');
    // the layout around the page stays
    await expect(app.header).toBeVisible();
    await expect(app.appError).toBeHidden();

    await app.tryAgain();
    await expect(app.routeError).toBeHidden();
    await expect(wallet.balance('1.5 SOL (devnet)')).toBeVisible();
  });
});
