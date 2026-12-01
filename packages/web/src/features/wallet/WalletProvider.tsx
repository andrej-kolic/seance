/**
 * Gives its children the browser's devnet wallets and the selected account,
 * which `localStorage` keeps across reloads.
 * Why Wallet Standard: docs/decisions/0029-wallet-kit-and-wallet-standard.md
 */

import React from 'react';
import { SelectedWalletAccountContextProvider } from '@solana/react';
import { SOLANA_DEVNET_CHAIN } from '@solana/wallet-standard-chains';
import { StandardConnect, StandardDisconnect } from '@wallet-standard/features';
import type { UiWallet } from '@wallet-standard/react';

const STORAGE_KEY = 'selected-wallet-account';

// Outside the component: a new object on each render would make the provider
// read the saved account again every time.
const savedAccount = {
  getSelectedWallet: () => localStorage.getItem(STORAGE_KEY),
  storeSelectedWallet: (accountKey: string) =>
    localStorage.setItem(STORAGE_KEY, accountKey),
  deleteSelectedWallet: () => localStorage.removeItem(STORAGE_KEY),
};

// Disconnect is optional in the standard, but `useDisconnect` throws while
// rendering for a wallet without it.
function canConnectOnDevnet(wallet: UiWallet): boolean {
  return (
    wallet.chains.includes(SOLANA_DEVNET_CHAIN) &&
    wallet.features.includes(StandardConnect) &&
    wallet.features.includes(StandardDisconnect)
  );
}

type WalletProviderProps = { children: React.ReactNode };

export function WalletProvider({
  children,
}: WalletProviderProps): React.JSX.Element {
  return (
    <SelectedWalletAccountContextProvider
      filterWallets={canConnectOnDevnet}
      stateSync={savedAccount}
    >
      {children}
    </SelectedWalletAccountContextProvider>
  );
}
