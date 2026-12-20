import {
  failRpcMethod,
  resetBalances,
  resetTokens,
  resetTransactions,
  tokenAccountAddress,
} from '@repo/core/mocks/handlers';
import { expect, test } from '../fixtures/app-target';
import { RPC_URLS } from '../lib/rpc-urls';
import { AppPage } from '../pages/app.page';
import { DashboardPage } from '../pages/dashboard.page';

const RECIPIENT = 'GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp';

test.describe('dashboard', () => {
  test('asks to install Phantom when the browser has no wallet', async ({
    page,
  }) => {
    const wallet = new DashboardPage(page);
    await wallet.goto();

    await wallet.openWalletMenu();

    await expect(wallet.walletMenu).toContainText('No Solana wallet found');
  });

  test('shows the address and balance once the wallet connects, and the connect button after disconnecting', async ({
    page,
  }) => {
    const wallet = new DashboardPage(page);
    const { address } = await wallet.addFakeWallet();
    resetBalances({ [address]: 2_250_000_000n });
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
    const wallet = new DashboardPage(page);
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

  test('lists recent transfers with direction, amount and explorer links, marking a failed one', async ({
    page,
  }) => {
    const signature =
      '5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW';
    const wallet = new DashboardPage(page);
    const { address } = await wallet.addFakeWallet();
    resetTransactions({
      [address]: [
        {
          signature,
          blockTime: 1_764_756_000,
          failed: true,
          transfer: {
            direction: 'sent',
            amount: 4_100_000n,
            counterparty: RECIPIENT,
          },
        },
      ],
    });
    await wallet.goto();

    await wallet.connect();

    const rows = wallet.transactions.getByRole('row');
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('failed');
    await expect(rows.first()).toContainText('-0.000005 SOL');
    await expect(rows.first().getByTitle(signature)).toHaveAttribute(
      'href',
      `https://explorer.solana.com/tx/${signature}?cluster=devnet`,
    );
  });

  test('opens every transaction as a table from "View all"', async ({
    page,
  }) => {
    const wallet = new DashboardPage(page);
    await wallet.addFakeWallet();
    await wallet.goto();
    await wallet.connect();

    await wallet.transactions
      .getByRole('link', { name: 'View all transactions' })
      .click();

    const table = page.getByTestId('transactions-page').getByRole('table');
    await expect(table.getByRole('row')).toHaveCount(4);
    await expect(table).toContainText('Received USDC');
    await expect(table).toContainText('+12.5 USDC');
  });

  test('lists the tokens by name or mint with explorer links and amounts, a 0 balance included', async ({
    page,
  }) => {
    const usdc = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';
    const wallet = new DashboardPage(page);
    const { address } = await wallet.addFakeWallet();
    resetTokens({
      [address]: [
        { mint: usdc, amount: 12_500_000n, decimals: 6 },
        {
          mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
          amount: 0n,
          decimals: 9,
        },
      ],
    });
    await wallet.goto();

    await wallet.connect();

    const rows = wallet.tokens.getByRole('row');
    // The unknown token's logo is the letter E, the first of its mint.
    await expect(rows).toHaveText(['USD Coin12.5 USDC', 'EEs9v…wNYB0']);
    await expect(
      rows.first().getByRole('link', { name: 'USD Coin' }),
    ).toHaveAttribute(
      'href',
      `https://explorer.solana.com/address/${usdc}?cluster=devnet`,
    );
  });

  test('opens every token as a table from "View all"', async ({ page }) => {
    const wallet = new DashboardPage(page);
    await wallet.addFakeWallet();
    await wallet.goto();
    await wallet.connect();

    await wallet.tokens.getByRole('link', { name: 'View all tokens' }).click();

    const table = page.getByTestId('tokens-page').getByRole('table');
    // The header row and the 2 tokens every mocked account holds.
    await expect(table.getByRole('row')).toHaveCount(3);
    await expect(table).toContainText('12.5 USDC');
  });

  test('says the account has no tokens', async ({ page }) => {
    const wallet = new DashboardPage(page);
    const { address } = await wallet.addFakeWallet();
    resetTokens({ [address]: [] });
    await wallet.goto();

    await wallet.connect();

    await expect(wallet.tokens).toContainText('No SPL tokens yet.');
  });

  test('shows the tokens error in place of the list, keeps the balance, and recovers on Try again', async ({
    page,
    network,
  }) => {
    network.use(
      failRpcMethod(RPC_URLS.devnet, 'getTokenAccountsByOwner', {
        once: true,
      }),
    );
    const wallet = new DashboardPage(page);
    await wallet.addFakeWallet();
    await wallet.goto();

    await wallet.connect();
    const error = wallet.tokens.getByRole('alert');
    await expect(error).toContainText('Could not load the tokens');
    await expect(wallet.balance('1.5 SOL (devnet)')).toBeVisible();

    await error.getByRole('button', { name: 'Try again' }).click();
    await expect(error).toBeHidden();
    await expect(wallet.tokens.getByRole('row')).toHaveCount(2);
  });

  test('shows the balance on the network the user picks, and keeps the pick after a reload', async ({
    page,
  }) => {
    const wallet = new DashboardPage(page);
    const { address } = await wallet.addFakeWallet();
    resetBalances(
      { [address]: 2_250_000_000n },
      { testnet: { [address]: 750_000_000n } },
    );
    await wallet.goto();
    await wallet.connect();
    await expect(wallet.balance('2.25 SOL (devnet)')).toBeVisible();

    await wallet.pickNetwork('testnet');
    await expect(wallet.balance('0.75 SOL (testnet)')).toBeVisible();

    await page.reload();
    await expect(wallet.networkPicker).toHaveValue('testnet');
    await expect(wallet.balance('0.75 SOL (testnet)')).toBeVisible();
  });

  test('keeps the wallet and network picked in the header on another page', async ({
    page,
  }) => {
    const wallet = new DashboardPage(page);
    const { address } = await wallet.addFakeWallet();
    resetBalances({}, { testnet: { [address]: 750_000_000n } });
    await page.goto('/settings');
    await wallet.connect();
    await wallet.pickNetwork('testnet');

    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Dashboard' })
      .click();
    await expect(wallet.balance('0.75 SOL (testnet)')).toBeVisible();
  });

  test('links to the faucet for the picked network with the address filled in', async ({
    page,
  }) => {
    const wallet = new DashboardPage(page);
    const { address } = await wallet.addFakeWallet();
    await wallet.goto();
    await wallet.connect();

    await expect(wallet.faucetLink('devnet')).toHaveAttribute(
      'href',
      `https://faucet.solana.com/?walletAddress=${address}&cluster=devnet`,
    );

    await wallet.pickNetwork('testnet');
    await expect(wallet.faucetLink('testnet')).toHaveAttribute(
      'href',
      `https://faucet.solana.com/?walletAddress=${address}&cluster=testnet`,
    );
  });

  test('signs a message and shows the signature as verified', async ({
    page,
  }) => {
    const wallet = new DashboardPage(page);
    await wallet.addFakeWallet();
    await wallet.goto();
    await wallet.connect();

    await wallet.sign();

    await expect(wallet.signing).toContainText('Verified');
  });

  test("shows the wallet's message when it refuses to sign, and keeps the balance", async ({
    page,
  }) => {
    const wallet = new DashboardPage(page);
    await wallet.addFakeWallet({ refuseSign: true });
    await wallet.goto();
    await wallet.connect();
    await expect(wallet.balance('1.5 SOL (devnet)')).toBeVisible();

    await wallet.sign();

    await expect(wallet.signing.getByRole('alert')).toHaveText(
      'Could not sign: User rejected the request.',
    );
    await expect(wallet.balance('1.5 SOL (devnet)')).toBeVisible();
  });

  test('sends SOL after showing the fee, then shows the signature, the new balance and the transaction', async ({
    page,
  }) => {
    const wallet = new DashboardPage(page);
    await wallet.addFakeWallet();
    await wallet.goto();
    await wallet.connect();
    await expect(wallet.balance('1.5 SOL (devnet)')).toBeVisible();

    await wallet.fillTransfer(RECIPIENT, '0.25');
    await expect(wallet.sending).toContainText('Network fee: 0.000005 SOL');
    await wallet.send();

    const link = wallet.sending.getByRole('link');
    await expect(link).toHaveAttribute(
      'href',
      /^https:\/\/explorer\.solana\.com\/tx\/\w+\?cluster=devnet$/,
    );
    await expect(wallet.balance('1.249995 SOL (devnet)')).toBeVisible();
    const signature = await link.getAttribute('title');
    await expect(
      wallet.transactions.getByTitle(signature ?? 'no signature'),
    ).toBeVisible();
  });

  test("shows the wallet's message when it refuses the transfer, and keeps the balance", async ({
    page,
  }) => {
    const wallet = new DashboardPage(page);
    await wallet.addFakeWallet({ refuseSign: true });
    await wallet.goto();
    await wallet.connect();
    await expect(wallet.balance('1.5 SOL (devnet)')).toBeVisible();

    await wallet.fillTransfer(RECIPIENT, '0.25');
    await wallet.send();

    await expect(wallet.sending.getByRole('alert')).toHaveText(
      'Could not send: User rejected the request.',
    );
    await expect(wallet.balance('1.5 SOL (devnet)')).toBeVisible();
  });

  test('shows the error when the send fails, and keeps the balance', async ({
    page,
    network,
  }) => {
    network.use(failRpcMethod(RPC_URLS.devnet, 'sendTransaction'));
    const wallet = new DashboardPage(page);
    await wallet.addFakeWallet();
    await wallet.goto();
    await wallet.connect();
    await expect(wallet.balance('1.5 SOL (devnet)')).toBeVisible();

    await wallet.fillTransfer(RECIPIENT, '0.25');
    await wallet.send();

    // A production build shows Kit's error as a code; a unit test checks the
    // dev build's text.
    await expect(wallet.sending.getByRole('alert')).toContainText(
      'Could not send: Solana error',
    );
    await expect(wallet.sending.getByRole('link')).toBeHidden();
    await expect(wallet.balance('1.5 SOL (devnet)')).toBeVisible();
  });

  test('sends a token after showing the fee, then shows the signature and the new amounts', async ({
    page,
  }) => {
    const wallet = new DashboardPage(page);
    await wallet.addFakeWallet();
    await wallet.goto();
    await wallet.connect();
    await expect(wallet.balance('1.5 SOL (devnet)')).toBeVisible();

    const form = await wallet.fillTokenTransfer('USDC', RECIPIENT, '2.5');
    await expect(form).toContainText('Network fee: 0.000005 SOL');
    await expect(form).not.toContainText('new token account');
    await form.getByRole('button', { name: 'Send' }).click();

    await expect(form.getByRole('link')).toHaveAttribute(
      'href',
      /^https:\/\/explorer\.solana\.com\/tx\/\w+\?cluster=devnet$/,
    );
    await expect(wallet.tokenRow('USD Coin')).toContainText('10 USDC');
    await expect(wallet.balance('1.499995 SOL (devnet)')).toBeVisible();
  });

  test("shows and charges the recipient's new token account when it has none", async ({
    page,
  }) => {
    resetTokens({ [RECIPIENT]: [] });
    const wallet = new DashboardPage(page);
    await wallet.addFakeWallet();
    await wallet.goto();
    await wallet.connect();
    await expect(wallet.balance('1.5 SOL (devnet)')).toBeVisible();

    const form = await wallet.fillTokenTransfer('USDC', RECIPIENT, '2.5');
    await expect(form).toContainText(
      "Recipient's new token account: 0.00203928 SOL",
    );
    await form.getByRole('button', { name: 'Send' }).click();

    await expect(form.getByRole('link')).toBeVisible();
    await expect(wallet.balance('1.49795572 SOL (devnet)')).toBeVisible();
  });

  test('refuses to send a token to a token account', async ({ page }) => {
    const wallet = new DashboardPage(page);
    const { address } = await wallet.addFakeWallet();
    await wallet.goto();
    await wallet.connect();

    const form = await wallet.fillTokenTransfer(
      'USDC',
      await tokenAccountAddress(
        address,
        '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU',
      ),
      '1',
    );

    await expect(form.getByRole('alert')).toContainText(
      'This address is not a wallet',
    );
    await expect(form.getByRole('button', { name: 'Send' })).toBeDisabled();
  });

  test(
    // @features: mainnet is optional, so its test runs on the build that turns
    // every optional feature on; a unit test checks that a build without its
    // address doesn't list it.
    'lists mainnet and shows its balance, on a build with its address',
    { tag: '@features' },
    async ({ page }) => {
      const wallet = new DashboardPage(page);
      const { address } = await wallet.addFakeWallet();
      resetBalances({}, { mainnet: { [address]: 3_000_000_000n } });
      await wallet.goto();
      await wallet.connect();

      await wallet.pickNetwork('mainnet');

      await expect(wallet.balance('3 SOL (mainnet)')).toBeVisible();
    },
  );
});
