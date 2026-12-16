/**
 * Shared setup for the jsdom tests of the dashboard (`/`), the `/nfts` page
 * and the header's wallet menu. A test file imports it first: it loads the
 * mocked RPC, which must start before Kit loads.
 */

import { resetRpcHandlers } from './rpc-server';
import { fireEvent, screen, within } from '@testing-library/react';
import {
  createFakeWalletKey,
  FAKE_WALLET_NAME,
  installFakeWallet,
  type FakeWalletKey,
} from '@repo/core/mocks/fake-wallet';
import {
  resetBalances,
  resetNfts,
  resetTokens,
  resetTransactions,
} from '@repo/core/mocks/handlers';
import { networkStore } from '../src/lib/wallet/network';

/**
 * Finds the fake wallet's Connect button in an open Connect menu, as
 * `findByRole('button', CONNECT_BUTTON)`. A closed menu isn't on the page;
 * `openConnectMenu` opens the header's.
 */
export const CONNECT_BUTTON = { name: `Connect ${FAKE_WALLET_NAME}` } as const;

let unregister: (() => void) | undefined;
// A new key for each test:
// docs/decisions/0006-test-wallet-signs-with-a-new-key-per-test.md
let key: FakeWalletKey | undefined;

/**
 * Before each test, it creates a new wallet key, puts back the fake RPC's
 * sample balances, transactions, tokens and NFTs, forgets the saved wallet and
 * picks devnet. After each test, it removes the fake wallet and every handler
 * the test added. Call it once at the top of the test file.
 */
export function setUpWalletPage(): void {
  beforeEach(async () => {
    key = await createFakeWalletKey();
    resetBalances();
    resetTransactions();
    resetTokens();
    resetNfts();
    localStorage.clear();
    // The store outlives localStorage.clear(); a test's pick would stay.
    networkStore.getState().setNetwork('devnet');
  });
  afterEach(() => {
    removeFakeWallet();
    resetRpcHandlers();
  });
}

/** This test's wallet key. */
export function walletKey(): FakeWalletKey {
  if (!key) throw new Error('Call setUpWalletPage() at the top of the file.');
  return key;
}

/** Installs the fake wallet with this test's key; removed after the test. */
export function addFakeWallet(
  options: Partial<Parameters<typeof installFakeWallet>[0]> = {},
): void {
  unregister = installFakeWallet({
    key: walletKey(),
    name: FAKE_WALLET_NAME,
    ...options,
  });
}

/** Removes the wallet `addFakeWallet` installed, as uninstalling it does. */
export function removeFakeWallet(): void {
  unregister?.();
  unregister = undefined;
}

/**
 * Opens the header's Connect menu. The header's, because the dashboard shows a
 * second one before a wallet connects.
 */
export async function openConnectMenu(): Promise<void> {
  const header = within(await screen.findByTestId('app-header'));
  fireEvent.click(await header.findByRole('button', { name: 'Connect' }));
}

/**
 * Opens the header's Connect menu, then clicks the fake wallet's Connect
 * button once it shows.
 */
export async function connect(): Promise<void> {
  await openConnectMenu();
  fireEvent.click(await screen.findByRole('button', CONNECT_BUTTON));
}

/** Opens the menu of the connected wallet, in the header. */
export async function openAccountMenu(): Promise<void> {
  const header = within(await screen.findByTestId('app-header'));
  fireEvent.click(
    await header.findByRole('button', { name: new RegExp(FAKE_WALLET_NAME) }),
  );
}

/** Picks Disconnect in the connected wallet's menu. */
export async function disconnect(): Promise<void> {
  await openAccountMenu();
  fireEvent.click(await screen.findByRole('button', { name: 'Disconnect' }));
}
