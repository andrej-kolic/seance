/**
 * Shared helper for the E2E tests of the dashboard (`/`) and the header's
 * wallet menu: finds their parts and does what a test needs (add the fake
 * wallet, open the page, connect, disconnect, pick a network, sign a message,
 * send SOL or a token).
 */

import type { Locator, Page } from '@playwright/test';
import {
  createFakeWalletKey,
  FAKE_WALLET_NAME,
  installFakeWallet,
  type FakeWalletKey,
} from '@repo/core/mocks/fake-wallet';

export class DashboardPage {
  readonly page: Page;
  readonly dashboard: Locator;
  readonly header: Locator;
  /** The header's Connect button, which opens the menu of wallets. */
  readonly connectButton: Locator;
  /** The open menu of wallets, which is drawn outside the header. */
  readonly walletMenu: Locator;
  readonly networkPicker: Locator;
  readonly balanceError: Locator;
  readonly tokens: Locator;
  readonly transactions: Locator;
  readonly signing: Locator;
  /** The Send section: the asset picker above the SOL or token form. */
  readonly sending: Locator;
  private key: FakeWalletKey | undefined;

  constructor(page: Page) {
    this.page = page;
    this.dashboard = page.getByTestId('home-page');
    this.header = page.getByTestId('app-header');
    this.connectButton = this.header.getByRole('button', {
      name: 'Connect',
      exact: true,
    });
    this.walletMenu = page.getByRole('dialog', { name: 'Wallets' });
    this.networkPicker = this.header.getByRole('combobox', {
      name: 'Network',
    });
    this.balanceError = this.dashboard
      .getByRole('alert')
      .filter({ hasText: 'Could not load the balance' });
    this.tokens = this.dashboard.getByRole('region', { name: 'Tokens' });
    this.transactions = this.dashboard.getByRole('region', {
      name: 'Recent transactions',
    });
    this.signing = this.dashboard.getByRole('region', {
      name: 'Sign a message',
    });
    this.sending = this.dashboard.getByRole('region', { name: 'Send' });
  }

  /**
   * Adds the fake wallet, with a new key, to every page this test opens from
   * now on, and returns the key: mock data is keyed by its address.
   * Why a new key:
   * docs/decisions/0006-test-wallet-signs-with-a-new-key-per-test.md
   */
  async addFakeWallet(
    options: { refuseSign?: boolean } = {},
  ): Promise<FakeWalletKey> {
    const key = await createFakeWalletKey();
    await this.page.addInitScript(installFakeWallet, {
      key,
      name: FAKE_WALLET_NAME,
      ...options,
    });
    this.key = key;
    return key;
  }

  /** The fake wallet's address on the page; call `addFakeWallet` first. */
  get address(): Locator {
    if (!this.key) throw new Error('Call addFakeWallet first.');
    return this.dashboard.getByText(this.key.address);
  }

  async goto(): Promise<void> {
    await this.page.goto('/');
  }

  /** Opens the header's menu of wallets. */
  async openWalletMenu(): Promise<void> {
    await this.connectButton.click();
  }

  async connect(): Promise<void> {
    await this.openWalletMenu();
    await this.walletMenu
      .getByRole('button', { name: `Connect ${FAKE_WALLET_NAME}` })
      .click();
  }

  async disconnect(): Promise<void> {
    await this.header.getByRole('button', { name: FAKE_WALLET_NAME }).click();
    await this.page.getByRole('button', { name: 'Disconnect' }).click();
  }

  /** Picks `network`, such as `testnet`, in the network dropdown. */
  async pickNetwork(network: string): Promise<void> {
    await this.networkPicker.selectOption(network);
  }

  async sign(): Promise<void> {
    await this.signing.getByRole('button', { name: 'Sign' }).click();
  }

  /**
   * Fills in a SOL transfer in the Send section, which starts with SOL
   * picked, `amount` in SOL such as `0.25`, without sending.
   */
  async fillTransfer(recipient: string, amount: string): Promise<void> {
    await this.sending
      .getByRole('textbox', { name: 'Recipient address' })
      .fill(recipient);
    await this.sending
      .getByRole('textbox', { name: 'Amount in SOL' })
      .fill(amount);
  }

  async send(): Promise<void> {
    await this.sending.getByRole('button', { name: 'Send' }).click();
  }

  /**
   * The row of the token labelled `label`: its name, such as `USD Coin`, or
   * its shortened mint when the app doesn't know it, such as `Es9v…wNYB`.
   */
  tokenRow(label: string): Locator {
    return this.tokens.getByRole('listitem').filter({ hasText: label });
  }

  /**
   * Picks the token labelled `label` in the Send section's asset picker, by
   * its symbol such as `USDC` or its shortened mint such as `Es9v…wNYB`, fills
   * in the transfer, `amount` in whole tokens such as `2.5`, and returns the
   * Send section, without sending.
   */
  async fillTokenTransfer(
    label: string,
    recipient: string,
    amount: string,
  ): Promise<Locator> {
    await this.sending
      .getByRole('combobox', { name: 'Asset' })
      .selectOption({ label });
    const form = this.sending;
    await form
      .getByRole('textbox', { name: 'Recipient address' })
      .fill(recipient);
    await form.getByRole('textbox', { name: 'Amount' }).fill(amount);
    return form;
  }

  /** The link to the web faucet, such as `Get devnet SOL`. */
  faucetLink(network: string): Locator {
    return this.dashboard.getByRole('link', { name: `Get ${network} SOL` });
  }

  /** The balance as the page shows it, such as `1.5 SOL (devnet)`. */
  balance(text: string): Locator {
    return this.dashboard.getByText(text);
  }
}
