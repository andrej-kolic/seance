/**
 * Shared setup for the `/wallet` page's jsdom tests. A test file imports it
 * first: it loads the mocked RPC, which must start before Kit loads.
 */

import { resetRpcHandlers } from '../../../../test/rpc-server';
import { fireEvent, screen } from '@testing-library/react';
import {
  createFakeWalletKey,
  FAKE_WALLET_NAME,
  installFakeWallet,
  type FakeWalletKey,
} from '@repo/core/mocks/fake-wallet';
import {
  resetBalances,
  resetTokens,
  resetTransactions,
} from '@repo/core/mocks/handlers';
import { settingsStore } from '../../../stores/settings';

/** The name of the fake wallet's Connect button. */
export const CONNECT = `Connect ${FAKE_WALLET_NAME}`;

let unregister: (() => void) | undefined;
// A new key for each test:
// docs/decisions/0006-test-wallet-signs-with-a-new-key-per-test.md
let key: FakeWalletKey | undefined;

/**
 * Before each test, it creates a new wallet key, puts back the fake RPC's
 * sample balances, transactions and tokens, forgets the saved wallet and
 * picks devnet. After each test, it removes the fake wallet and every handler
 * the test added. Call it once at the top of the test file.
 */
export function setUpWalletPage(): void {
  beforeEach(async () => {
    key = await createFakeWalletKey();
    resetBalances();
    resetTransactions();
    resetTokens();
    localStorage.clear();
    // The store outlives localStorage.clear(); a test's pick would stay.
    settingsStore.getState().setNetwork('devnet');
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

/** Clicks the fake wallet's Connect button once it shows. */
export async function connect(): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: CONNECT }));
}
