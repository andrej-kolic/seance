/**
 * Wallet page (`/wallet`): connects a Solana wallet, such as Phantom, shows
 * its address, its balance and its recent transactions on the network the user
 * picks, and has it sign a message.
 */

import React from 'react';
import { NetworkPicker } from './NetworkPicker';
import { WalletClientProvider } from './WalletClientProvider';
import { WalletPanel } from './WalletPanel';
import './styles.css';

export function WalletPage(): React.JSX.Element {
  return (
    <section
      className="WalletPage"
      aria-label="Wallet"
      data-testid="wallet-page"
    >
      <h1>Phantom wallet</h1>
      <NetworkPicker />
      <WalletClientProvider>
        <WalletPanel />
      </WalletClientProvider>
    </section>
  );
}
