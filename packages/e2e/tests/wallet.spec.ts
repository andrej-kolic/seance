import {
  failRpcMethod,
  resetBalances,
  resetTransactions,
} from '@repo/core/mocks/handlers';
import { expect, test } from '../fixtures/app-target';
import { FAKE_ACCOUNT } from '@repo/core/mocks/fake-wallet';
import { RPC_URLS } from '../lib/rpc-urls';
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

  test('shows the balance error in place of the balance, keeps the network dropdown, and recovers on Try again', async ({
    page,
    network,
  }) => {
    network.use(failRpcMethod(RPC_URLS.devnet, 'getBalance', { once: true }));
    const app = new AppPage(page);
    const wallet = new WalletPage(page);
    await wallet.addFakeWallet();
    await wallet.goto();

    await wallet.connect();
    await expect(wallet.balanceError).toContainText(
      'Could not load the balance',
    );
    await expect(wallet.networkPicker).toBeVisible();
    await expect(app.routeError).toBeHidden();

    await wallet.balanceError
      .getByRole('button', { name: 'Try again' })
      .click();
    await expect(wallet.balanceError).toBeHidden();
    await expect(wallet.balance('1.5 SOL (devnet)')).toBeVisible();
  });

  test('lists recent transactions with explorer links, marking a failed one', async ({
    page,
  }) => {
    const signature =
      '5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW';
    resetTransactions({
      [FAKE_ACCOUNT]: [{ signature, blockTime: 1_764_756_000, failed: true }],
    });
    const wallet = new WalletPage(page);
    await wallet.addFakeWallet();
    await wallet.goto();

    await wallet.connect();

    const rows = wallet.transactions.getByRole('listitem');
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('failed');
    await expect(
      rows.first().getByRole('link', { name: '5VER…kQUW' }),
    ).toHaveAttribute(
      'href',
      `https://explorer.solana.com/tx/${signature}?cluster=devnet`,
    );
  });

  test('shows the balance on the network the user picks, and keeps the pick after a reload', async ({
    page,
  }) => {
    resetBalances(
      { [FAKE_ACCOUNT]: 2_250_000_000n },
      { testnet: { [FAKE_ACCOUNT]: 750_000_000n } },
    );
    const wallet = new WalletPage(page);
    await wallet.addFakeWallet();
    await wallet.goto();
    await wallet.connect();
    await expect(wallet.balance('2.25 SOL (devnet)')).toBeVisible();

    await wallet.pickNetwork('testnet');
    await expect(wallet.balance('0.75 SOL (testnet)')).toBeVisible();

    await page.reload();
    await expect(wallet.networkPicker).toHaveValue('testnet');
    await expect(wallet.balance('0.75 SOL (testnet)')).toBeVisible();
  });

  test(
    // @features: only the features build has a mainnet address; a unit test
    // checks that a build without one doesn't list it.
    'lists mainnet and shows its balance, on a build with its address',
    { tag: '@features' },
    async ({ page }) => {
      resetBalances({}, { mainnet: { [FAKE_ACCOUNT]: 3_000_000_000n } });
      const wallet = new WalletPage(page);
      await wallet.addFakeWallet();
      await wallet.goto();
      await wallet.connect();

      await wallet.pickNetwork('mainnet');

      await expect(wallet.balance('3 SOL (mainnet)')).toBeVisible();
    },
  );
});
