/**
 * Shared helper for the E2E tests of the wallet page: finds its parts and does
 * what a test needs (add the fake wallet, open the page, connect, disconnect,
 * pick a network).
 */

import type { Locator, Page } from '@playwright/test';
import {
  FAKE_ACCOUNT,
  FAKE_ACCOUNT_PUBLIC_KEY,
  FAKE_WALLET_NAME,
  installFakeWallet,
} from '@repo/core/mocks/fake-wallet';

export class WalletPage {
  readonly page: Page;
  readonly walletPage: Locator;
  readonly connectButton: Locator;
  readonly address: Locator;
  readonly networkPicker: Locator;
  readonly balanceError: Locator;
  readonly transactions: Locator;

  constructor(page: Page) {
    this.page = page;
    this.walletPage = page.getByTestId('wallet-page');
    this.connectButton = this.walletPage.getByRole('button', {
      name: `Connect ${FAKE_WALLET_NAME}`,
    });
    this.address = this.walletPage.getByText(FAKE_ACCOUNT);
    this.networkPicker = this.walletPage.getByRole('combobox', {
      name: 'Network',
    });
    this.balanceError = this.walletPage
      .getByRole('alert')
      .filter({ hasText: 'Could not load the balance' });
    this.transactions = this.walletPage.getByRole('region', {
      name: 'Recent transactions',
    });
  }

  /** Adds the fake wallet to every page this test opens from now on. */
  async addFakeWallet(): Promise<void> {
    await this.page.addInitScript(installFakeWallet, {
      address: FAKE_ACCOUNT,
      publicKey: FAKE_ACCOUNT_PUBLIC_KEY,
      name: FAKE_WALLET_NAME,
    });
  }

  async goto(): Promise<void> {
    await this.page.goto('/wallet');
  }

  async connect(): Promise<void> {
    await this.connectButton.click();
  }

  async disconnect(): Promise<void> {
    await this.walletPage.getByRole('button', { name: 'Disconnect' }).click();
  }

  /** Picks `network`, such as `testnet`, in the network dropdown. */
  async pickNetwork(network: string): Promise<void> {
    await this.networkPicker.selectOption(network);
  }

  /** The balance as the page shows it, such as `1.5 SOL (devnet)`. */
  balance(text: string): Locator {
    return this.walletPage.getByText(text);
  }
}
