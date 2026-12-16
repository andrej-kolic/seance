import { useId, useState } from 'react';
import { useWallets } from '@solana/kit-plugin-wallet/react';
import { Button } from '@repo/ui';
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

// A popover opens centred in the viewport by default, so it's anchored to its
// button: to the right of its left edge, or flipped to the left when there is
// no room, as in the header. A browser without anchor positioning shows it at
// the top right corner instead.
const menuClass =
  'inset-auto top-4 right-4 m-0 rounded-2xl border bg-popover p-3 text-sm text-popover-foreground shadow-lg supports-[position-area:bottom]:top-auto supports-[position-area:bottom]:right-auto supports-[position-area:bottom]:mt-1 supports-[position-area:bottom]:[position-anchor:--wallet-connect] supports-[position-area:bottom]:[position-area:bottom_span-right] supports-[position-area:bottom]:[position-try-fallbacks:flip-inline]';

/**
 * A Connect button that opens a menu of the installed wallets, such as
 * "Connect Phantom" and "Connect Demo wallet", or a link to install Phantom
 * when there is none. The header and the dashboard each show one.
 */
export function ConnectMenu() {
  const walletClient = useWalletClient();
  const wallets = useWallets(walletClient);
  const menuId = useId();
  // Closing the menu only hides it, so each wallet's connect error would stay;
  // a new key on close drops them.
  const [closeCount, setCloseCount] = useState(0);

  return (
    // Each Connect button anchors its own menu: the header and the dashboard
    // both show one, and the anchor name would otherwise match only the last.
    <div className="inline-block [anchor-scope:--wallet-connect]">
      <Button className="[anchor-name:--wallet-connect]" popoverTarget={menuId}>
        Connect
      </Button>
      <div
        id={menuId}
        popover="auto"
        className={menuClass}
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
          <ul key={closeCount} className="flex flex-col gap-2">
            {wallets.map((candidate) => (
              <li key={walletKey(candidate)}>
                <ConnectButton wallet={candidate} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
