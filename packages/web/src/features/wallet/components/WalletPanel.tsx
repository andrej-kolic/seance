import React, { useState } from 'react';
import {
  useConnectedWallet,
  useWallets,
  useWalletStatus,
} from '@solana/kit-plugin-wallet/react';
import type { UiWallet } from '../client';
import { useWalletClient } from './WalletClientProvider';
import { useDisconnectWallet } from '../hooks/use-disconnect-wallet';
import { ConnectButton } from './ConnectButton';
import { ConnectedAccount } from './ConnectedAccount';

// Two wallets may share a name, so a React key comes from the wallet's handle:
// the plugin reuses it until the wallet's accounts, chains or features change.
const walletKeys = new WeakMap<UiWallet, number>();
let nextWalletKey = 0;

function walletKey(wallet: UiWallet): number {
  let key = walletKeys.get(wallet);
  if (key === undefined) {
    key = nextWalletKey++;
    walletKeys.set(wallet, key);
  }
  return key;
}

export function WalletPanel(): React.JSX.Element | null {
  const walletClient = useWalletClient();
  const status = useWalletStatus(walletClient);
  const wallets = useWallets(walletClient);
  const connected = useConnectedWallet(walletClient);
  // Here, not in ConnectedAccount: a failed disconnect still forgets the
  // account, so its message must outlive that component.
  const { error, disconnectAction, isDisconnecting } = useDisconnectWallet();
  // A connect hides the last disconnect failure; useActionState can't reset.
  const [dismissedError, setDismissedError] = useState<typeof error>(null);
  const shownError = error === dismissedError ? null : error;

  // Showing Connect buttons before the saved wallet reconnects would flash.
  // 'pending' lasts one storage read; 'reconnecting' waits up to 3 s for a
  // saved wallet that is not installed.
  if (status === 'pending') return null;
  if (status === 'reconnecting') return <p>Loading…</p>;

  if (connected) {
    return (
      <ConnectedAccount
        account={connected.account}
        wallet={connected.wallet}
        disconnectAction={disconnectAction}
        isDisconnecting={isDisconnecting}
      />
    );
  }

  const disconnectError = shownError && (
    <p role="alert">Could not disconnect: {shownError.message}</p>
  );

  if (wallets.length === 0) {
    return (
      <>
        {disconnectError}
        <p>
          No Solana wallet found. Install{' '}
          <a
            href="https://phantom.com/download"
            target="_blank"
            rel="noopener noreferrer"
          >
            Phantom
          </a>
          , then reload this page.
        </p>
      </>
    );
  }

  return (
    <>
      {disconnectError}
      <ul className="WalletPage__wallets">
        {wallets.map((candidate) => (
          <li key={walletKey(candidate)}>
            <ConnectButton
              wallet={candidate}
              onConnectStart={() => setDismissedError(error)}
            />
          </li>
        ))}
      </ul>
    </>
  );
}
