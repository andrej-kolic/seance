/**
 * Wallet page (`/wallet`): shows the address, balance, tokens and recent
 * transactions of the wallet connected in the header, on the network picked
 * there, has it sign a message, and sends SOL and tokens from it. On devnet
 * and testnet it links to the web faucet for SOL.
 */

import React from 'react';
import { WalletPanel } from '../../features/wallet/components/WalletPanel';

export function WalletPage(): React.JSX.Element {
  return (
    <section
      className="WalletPage"
      aria-label="Wallet"
      data-testid="wallet-page"
    >
      <h1>Phantom wallet</h1>
      <WalletPanel />
    </section>
  );
}
