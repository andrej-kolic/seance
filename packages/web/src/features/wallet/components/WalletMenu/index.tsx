import React, { useId, useState } from 'react';
import {
  useConnectedWallet,
  useWallets,
  useWalletStatus,
} from '@solana/kit-plugin-wallet/react';
import type { UiWallet } from '../../../../lib/wallet/client';
import { shortenBase58 } from '../../../../utils/base58';
import { useDisconnectWallet } from '../../../../lib/wallet/hooks/use-disconnect-wallet';
import { ConnectButton } from '../ConnectButton';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';
import './styles.css';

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

/**
 * The header's wallet part, on every page: the connected account's shortened
 * address, such as `4zMM…ncDU`, and Disconnect; otherwise a Connect button
 * that opens a menu of the installed wallets.
 */
export function WalletMenu(): React.JSX.Element | null {
  const walletClient = useWalletClient();
  const status = useWalletStatus(walletClient);
  const wallets = useWallets(walletClient);
  const connected = useConnectedWallet(walletClient);
  // Here, not beside Disconnect: a failed disconnect still forgets the
  // account, so its message must outlive that button.
  const { error, disconnectAction, isDisconnecting } = useDisconnectWallet();
  // A connect hides the last disconnect failure; useActionState can't reset.
  const [dismissedError, setDismissedError] = useState<typeof error>(null);
  const shownError = error === dismissedError ? null : error;
  const menuId = useId();
  // Closing the menu only hides it, so each wallet's connect error would stay;
  // a new key on close drops them.
  const [closeCount, setCloseCount] = useState(0);

  // Showing Connect before the saved wallet reconnects would flash.
  // 'pending' lasts one storage read; 'reconnecting' waits up to 3 s for a
  // saved wallet that is not installed.
  if (status === 'pending') return null;
  if (status === 'reconnecting') return <p className="WalletMenu">Loading…</p>;

  if (connected) {
    return (
      <div className="WalletMenu">
        <span className="WalletMenu__address" title={connected.account.address}>
          {shortenBase58(connected.account.address)}
        </span>
        <form action={disconnectAction}>
          <button type="submit" disabled={isDisconnecting}>
            Disconnect
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="WalletMenu">
      {shownError && (
        <p role="alert">Could not disconnect: {shownError.message}</p>
      )}
      <button
        type="button"
        className="WalletMenu__connect"
        popoverTarget={menuId}
      >
        Connect
      </button>
      <div
        id={menuId}
        popover="auto"
        className="WalletMenu__menu"
        onToggle={(event) => {
          if (event.newState === 'closed') setCloseCount((count) => count + 1);
        }}
      >
        {wallets.length === 0 ? (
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
        ) : (
          <ul key={closeCount} className="WalletMenu__wallets">
            {wallets.map((candidate) => (
              <li key={walletKey(candidate)}>
                <ConnectButton
                  wallet={candidate}
                  onConnectStart={() => setDismissedError(error)}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
