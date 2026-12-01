/**
 * Wallet page (`/wallet`): connects a Solana wallet, such as Phantom, and shows
 * its address and devnet balance.
 */

import React from 'react';
import { WalletProvider } from './WalletProvider';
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
      <WalletProvider>
        <WalletPanel />
      </WalletProvider>
    </section>
  );
}
