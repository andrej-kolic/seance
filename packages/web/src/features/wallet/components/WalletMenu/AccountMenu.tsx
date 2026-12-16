import { useState } from 'react';
import type { WalletState } from '@solana/kit-plugin-wallet';
import { useWallets } from '@solana/kit-plugin-wallet/react';
import { Button, Popover, PopoverContent, PopoverTrigger } from '@repo/ui';
import { ChevronDown, LogOut } from 'lucide-react';
import { useConnectWallet } from '../../../../lib/wallet/hooks/use-connect-wallet';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';
import { shortenBase58 } from '../../../../utils/base58';
import { walletKey } from '../../wallet-key';
import { ConnectButton } from '../ConnectButton';
import { CopyAddressButton } from './CopyAddressButton';

interface AccountMenuProps {
  connected: NonNullable<WalletState['connected']>;
  disconnectAction: () => void;
  isDisconnecting: boolean;
}

/**
 * A button with the connected wallet's icon and the account's shortened
 * address, such as `4zMM…ncDU`, that opens a menu with "Copy address", a
 * "Switch to <wallet>" row for each other installed wallet, and "Disconnect".
 */
export function AccountMenu({
  connected,
  disconnectAction,
  isDisconnecting,
}: AccountMenuProps) {
  const wallets = useWallets(useWalletClient());
  const otherWallets = wallets.filter((wallet) => wallet !== connected.wallet);
  // Controlled, so a finished switch closes the menu.
  const [isOpen, setIsOpen] = useState(false);
  // Here, not in the row: a wallet may refuse after the menu closes, and the
  // reason must still show when it opens again.
  const { attempt, connect, dismissError } = useConnectWallet(() =>
    setIsOpen(false),
  );

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open) dismissError();
  };

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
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
        {otherWallets.map((wallet) => (
          <ConnectButton
            key={walletKey(wallet)}
            wallet={wallet}
            label="Switch to"
            attempt={attempt}
            onConnect={connect}
          />
        ))}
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
