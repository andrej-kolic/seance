/**
 * Shared helper for the E2E tests of the wallet page and the header's wallet
 * menu: finds their parts and does what a test needs (add the fake wallet,
 * open the page, connect, disconnect, pick a network, sign a message, send SOL
 * or a token).
 */

import type { Locator, Page } from '@playwright/test';
import {
  createFakeWalletKey,
  FAKE_WALLET_NAME,
  installFakeWallet,
  type FakeWalletKey,
} from '@repo/core/mocks/fake-wallet';

export class WalletPage {
  readonly page: Page;
  readonly walletPage: Locator;
  readonly header: Locator;
  /** The header's Connect button, which opens the menu of wallets. */
  readonly connectButton: Locator;
  readonly networkPicker: Locator;
  readonly balanceError: Locator;
  readonly tokens: Locator;
  readonly transactions: Locator;
  readonly signing: Locator;
  readonly sending: Locator;
  private key: FakeWalletKey | undefined;

  constructor(page: Page) {
    this.page = page;
    this.walletPage = page.getByTestId('wallet-page');
    this.header = page.getByTestId('app-header');
    this.connectButton = this.header.getByRole('button', {
      name: 'Connect',
      exact: true,
    });
    this.networkPicker = this.header.getByRole('combobox', {
      name: 'Network',
    });
    this.balanceError = this.walletPage
      .getByRole('alert')
      .filter({ hasText: 'Could not load the balance' });
    this.tokens = this.walletPage.getByRole('region', { name: 'Tokens' });
    this.transactions = this.walletPage.getByRole('region', {
      name: 'Recent transactions',
    });
    this.signing = this.walletPage.getByRole('region', {
      name: 'Sign a message',
    });
    this.sending = this.walletPage.getByRole('dialog', { name: 'Send SOL' });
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
    return this.walletPage.getByText(this.key.address);
  }

  async goto(): Promise<void> {
    await this.page.goto('/wallet');
  }

  /** Opens the header's menu of wallets. */
  async openWalletMenu(): Promise<void> {
    await this.connectButton.click();
  }

  async connect(): Promise<void> {
    await this.openWalletMenu();
    await this.header
      .getByRole('button', { name: `Connect ${FAKE_WALLET_NAME}` })
      .click();
  }

  async disconnect(): Promise<void> {
    await this.header.getByRole('button', { name: 'Disconnect' }).click();
  }

  /** Picks `network`, such as `testnet`, in the network dropdown. */
  async pickNetwork(network: string): Promise<void> {
    await this.networkPicker.selectOption(network);
  }

  async sign(): Promise<void> {
    await this.signing.getByRole('button', { name: 'Sign' }).click();
  }

  /** Opens the Send SOL dialog from the balance row. */
  async openSendSol(): Promise<void> {
    await this.walletPage.getByRole('button', { name: 'Send SOL' }).click();
  }

  /**
   * Opens the Send SOL dialog and fills in the transfer, `amount` in SOL such
   * as `0.25`, without sending.
   */
  async fillTransfer(recipient: string, amount: string): Promise<void> {
    await this.openSendSol();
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
   * Opens the send dialog of the token labelled `label`, as in `tokenRow`,
   * fills in the transfer, `amount` in whole tokens such as `2.5`, and
   * returns the dialog, without sending.
   */
  async fillTokenTransfer(
    label: string,
    recipient: string,
    amount: string,
  ): Promise<Locator> {
    await this.tokenRow(label).getByRole('button', { name: 'Send' }).click();
    const form = this.walletPage.getByRole('dialog', {
      name: `Send ${label}`,
    });
    await form
      .getByRole('textbox', { name: 'Recipient address' })
      .fill(recipient);
    await form.getByRole('textbox', { name: 'Amount' }).fill(amount);
    return form;
  }

  /** The link to the web faucet, such as `Get devnet SOL`. */
  faucetLink(network: string): Locator {
    return this.walletPage.getByRole('link', { name: `Get ${network} SOL` });
  }

  /** The balance as the page shows it, such as `1.5 SOL (devnet)`. */
  balance(text: string): Locator {
    return this.walletPage.getByText(text);
  }
}
