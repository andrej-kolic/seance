import { useState } from 'react';
import {
  useConnectedWallet,
  useWalletStatus,
} from '@solana/kit-plugin-wallet/react';
import {
  Alert,
  AlertDescription,
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@repo/ui';
import { ChevronDown, LogOut } from 'lucide-react';
import { shortenBase58 } from '../../../../utils/base58';
import { useDisconnectWallet } from '../../../../lib/wallet/hooks/use-disconnect-wallet';
import { ConnectMenu } from '../ConnectMenu';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';
import { CopyAddressButton } from './CopyAddressButton';

/**
 * The header's wallet part, on every page: a button with the connected wallet's
 * icon and the account's shortened address, such as `4zMM…ncDU`, that opens a
 * menu with "Copy address" and "Disconnect"; otherwise a Connect button that
 * opens a menu of the installed wallets.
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
      <Popover>
        <PopoverTrigger render={<Button variant="outline" />}>
          <img
            src={connected.wallet.icon}
            alt={connected.wallet.name}
            title={connected.wallet.name}
            width={20}
            height={20}
          />
          <span className="font-mono" title={connected.account.address}>
            {shortenBase58(connected.account.address)}
          </span>
          <ChevronDown data-icon="inline-end" />
        </PopoverTrigger>
        <PopoverContent
          align="end"
          aria-label="Wallet"
          className="w-48 gap-1 p-1.5"
        >
          <CopyAddressButton
            key={connected.account.address}
            address={connected.account.address}
          />
          <form action={disconnectAction}>
            <Button
              type="submit"
              variant="ghost"
              className="w-full justify-start"
              disabled={isDisconnecting}
            >
              <LogOut data-icon="inline-start" />
              Disconnect
            </Button>
          </form>
        </PopoverContent>
      </Popover>
    );
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      {shownError && (
        <Alert variant="destructive">
          <AlertDescription>
            Could not disconnect: {shownError.message}
          </AlertDescription>
        </Alert>
      )}
      <ConnectMenu />
    </div>
  );
}
