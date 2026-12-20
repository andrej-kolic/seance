import { expect, test } from '../fixtures/app-target';
import { DashboardPage } from '../pages/dashboard.page';

// These tests check the fake RPC built into the app. They run only with
// `APP_REACT_RPC_URL_DEVNET=mock APP_REACT_RPC_URL_TESTNET=mock pnpm e2e`.
// They connect the Demo wallet that build lists, so they add no fake wallet:
// one of their own would show a second "Connect Demo wallet" button.

test(
  'shows the sample balance from the mock inside the app',
  { tag: '@in-app-mock' },
  async ({ page }) => {
    const wallet = new DashboardPage(page);
    await wallet.goto();
    // On a mocked network the intro says the data is fake instead of linking
    // to the development site.
    await expect(
      page.getByText('Fake data: connect “Demo wallet” to try it.'),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Try the demo' })).toHaveCount(
      0,
    );
    await wallet.openWalletMenu();
    // The menu lists the Demo wallet itself, so it doesn't link to the
    // development site.
    await expect(
      wallet.walletMenu.getByRole('link', { name: 'No wallet? Try the demo' }),
    ).toHaveCount(0);
    await wallet.page.keyboard.press('Escape');

    await wallet.connect();

    await expect(wallet.balance('1.5 SOL (devnet)')).toBeVisible();
    await wallet.pickNetwork('testnet');
    await expect(wallet.balance('1.5 SOL (testnet)')).toBeVisible();
  },
);

test(
  'sends SOL through the mock inside the app, with no RPC request leaving the page',
  { tag: '@in-app-mock' },
  async ({ page }) => {
    // The mock answers in memory: a JSON-RPC POST or a WebSocket here would
    // mean a network bypassed it.
    const leftThePage: string[] = [];
    page.on('request', (request) => {
      if (request.postData()?.includes('"jsonrpc"'))
        leftThePage.push(request.url());
    });
    page.on('websocket', (socket) => leftThePage.push(socket.url()));
    const wallet = new DashboardPage(page);
    await wallet.goto();
    await wallet.connect();
    await expect(wallet.balance('1.5 SOL (devnet)')).toBeVisible();

    await wallet.fillTransfer(
      'GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp',
      '0.25',
    );
    await wallet.send();

    await expect(wallet.sending).toContainText('Sent');
    await expect(wallet.sending.getByRole('link')).toBeVisible();
    await expect(wallet.balance('1.249995 SOL (devnet)')).toBeVisible();
    expect(leftThePage).toEqual([]);
  },
);
