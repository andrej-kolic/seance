import React from 'react';
import {
  useConnectedWallet,
  useWalletStatus,
} from '@solana/kit-plugin-wallet/react';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';
import { ConnectedAccount } from '../ConnectedAccount';
import './styles.css';

/**
 * The connected account's details, or, with no wallet connected, a pointer to
 * the header's Connect button.
 */
export function WalletPanel(): React.JSX.Element | null {
  const walletClient = useWalletClient();
  const status = useWalletStatus(walletClient);
  const connected = useConnectedWallet(walletClient);

  // The header's wallet menu shows the wait for a saved wallet.
  if (status === 'pending' || status === 'reconnecting') return null;

  if (connected) {
    return (
      <ConnectedAccount account={connected.account} wallet={connected.wallet} />
    );
  }

  return (
    <p>Connect a wallet with the Connect button at the top of the page.</p>
  );
}
