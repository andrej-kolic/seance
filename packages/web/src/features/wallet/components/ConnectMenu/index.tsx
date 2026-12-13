import { useId, useState } from 'react';
import { useWallets } from '@solana/kit-plugin-wallet/react';
import type { UiWallet } from '../../../../lib/wallet/client';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';
import { ConnectButton } from '../ConnectButton';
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

interface ConnectMenuProps {
  /** Called when a wallet's Connect button is clicked. */
  onConnectStart?: () => void;
}

/**
 * A Connect button that opens a menu of the installed wallets, such as
 * "Connect Phantom" and "Connect Demo wallet", or a link to install Phantom
 * when there is none. The header and the dashboard each show one.
 */
export function ConnectMenu({ onConnectStart }: ConnectMenuProps) {
  const walletClient = useWalletClient();
  const wallets = useWallets(walletClient);
  const menuId = useId();
  // Closing the menu only hides it, so each wallet's connect error would stay;
  // a new key on close drops them.
  const [closeCount, setCloseCount] = useState(0);

  return (
    <div className="ConnectMenu">
      <button
        type="button"
        className="ConnectMenu__connect"
        popoverTarget={menuId}
      >
        Connect
      </button>
      <div
        id={menuId}
        popover="auto"
        className="ConnectMenu__menu"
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
          <ul key={closeCount} className="ConnectMenu__wallets">
            {wallets.map((candidate) => (
              <li key={walletKey(candidate)}>
                <ConnectButton
                  wallet={candidate}
                  onConnectStart={() => onConnectStart?.()}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
