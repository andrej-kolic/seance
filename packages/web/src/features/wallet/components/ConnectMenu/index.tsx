import { useWallets } from '@solana/kit-plugin-wallet/react';
import { Button, Popover, PopoverContent, PopoverTrigger } from '@repo/ui';
import type { UiWallet } from '../../../../lib/wallet/client';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';
import { ConnectButton } from '../ConnectButton';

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
 * A Connect button that opens a menu of the installed wallets, such as
 * "Connect Phantom" and "Connect Demo wallet", or a link to install Phantom
 * when there is none. The header and the dashboard each show one.
 */
export function ConnectMenu() {
  const walletClient = useWalletClient();
  const wallets = useWallets(walletClient);

  return (
    <Popover>
      <PopoverTrigger render={<Button />}>Connect</PopoverTrigger>
      <PopoverContent align="start" aria-label="Wallets">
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
          <ul className="flex flex-col gap-2">
            {wallets.map((candidate) => (
              <li key={walletKey(candidate)}>
                <ConnectButton wallet={candidate} />
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
