import { useState } from 'react';
import {
  useConnectedWallet,
  useWalletStatus,
} from '@solana/kit-plugin-wallet/react';
import { Button } from '@repo/ui';
import { shortenBase58 } from '../../../../utils/base58';
import { useDisconnectWallet } from '../../../../lib/wallet/hooks/use-disconnect-wallet';
import { ConnectMenu } from '../ConnectMenu';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';

/**
 * The header's wallet part, on every page: the connected wallet's icon and
 * name with the account's shortened address, such as `Phantom 4zMM…ncDU`, and
 * Disconnect; otherwise a Connect button that opens a menu of the installed
 * wallets.
 */
export function WalletMenu() {
  const walletClient = useWalletClient();
  const status = useWalletStatus(walletClient);
  const connected = useConnectedWallet(walletClient);
  // Here, not beside Disconnect: a failed disconnect still forgets the
  // account, so its message must outlive that button.
  const { error, disconnectAction, isDisconnecting } = useDisconnectWallet();
  // A connect hides the last disconnect failure; useActionState can't reset.
  // Watching the status, not a click, catches the dashboard's Connect too.
  const [dismissedError, setDismissedError] = useState<typeof error>(null);
  if (status === 'connecting' && error !== dismissedError) {
    setDismissedError(error);
  }
  const shownError = error === dismissedError ? null : error;

  // Showing Connect before the saved wallet reconnects would flash.
  // 'pending' lasts one storage read; 'reconnecting' waits up to 3 s for a
  // saved wallet that is not installed.
  if (status === 'pending') return null;
  if (status === 'reconnecting') return <p>Loading…</p>;

  if (connected) {
    return (
      <div className="inline-flex flex-wrap items-center gap-2">
        <img src={connected.wallet.icon} alt="" width={20} height={20} />
        <span className="font-semibold">{connected.wallet.name}</span>
        <span className="font-mono" title={connected.account.address}>
          {shortenBase58(connected.account.address)}
        </span>
        <form action={disconnectAction}>
          <Button type="submit" variant="outline" disabled={isDisconnecting}>
            Disconnect
          </Button>
        </form>
      </div>
    );
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      {shownError && (
        <p role="alert" className="text-destructive">
          Could not disconnect: {shownError.message}
        </p>
      )}
      <ConnectMenu />
    </div>
  );
}
