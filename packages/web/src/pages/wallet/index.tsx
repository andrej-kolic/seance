/**
 * Wallet page (`/wallet`): shows the address, balance, tokens and recent
 * transactions of the wallet connected in the header, on the network picked
 * there, has it sign a message, and sends SOL and tokens from it. On devnet
 * and testnet it links to the web faucet for SOL.
 */

import React from 'react';
import {
  useConnectedWallet,
  useWalletStatus,
} from '@solana/kit-plugin-wallet/react';
import { useWalletClient } from '../../lib/wallet/hooks/use-wallet-client';
import { ConnectedAccount } from './ConnectedAccount';

export function WalletPage(): React.JSX.Element {
  const walletClient = useWalletClient();
  const status = useWalletStatus(walletClient);
  const connected = useConnectedWallet(walletClient);

  return (
    <section
      className="WalletPage"
      aria-label="Wallet"
      data-testid="wallet-page"
    >
      <h1>Phantom wallet</h1>
      {/* The header's wallet menu shows the wait for a saved wallet. */}
      {status === 'pending' || status === 'reconnecting' ? null : connected ? (
        <ConnectedAccount
          account={connected.account}
          wallet={connected.wallet}
        />
      ) : (
        <p>Connect a wallet with the Connect button at the top of the page.</p>
      )}
    </section>
  );
}
