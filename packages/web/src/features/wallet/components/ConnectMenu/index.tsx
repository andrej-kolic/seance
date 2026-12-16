import { useWallets } from '@solana/kit-plugin-wallet/react';
import { Button, Popover, PopoverContent, PopoverTrigger } from '@repo/ui';
import { useConnectWallet } from '../../../../lib/wallet/hooks/use-connect-wallet';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';
import { walletKey } from '../../wallet-key';
import { ConnectButton } from '../ConnectButton';

/**
 * A Connect button that opens a menu of the installed wallets, such as
 * "Connect Phantom" and "Connect Demo wallet", or a link to install Phantom
 * when there is none. The header and the dashboard each show one.
 */
export function ConnectMenu() {
  const walletClient = useWalletClient();
  const wallets = useWallets(walletClient);
  // Here, not in the row: a wallet may refuse after the menu closes, and the
  // reason must still show when it opens again.
  const { attempt, connect, dismissError } = useConnectWallet();

  return (
    <Popover
      onOpenChange={(open) => {
        if (!open) dismissError();
      }}
    >
      <PopoverTrigger render={<Button />}>Connect</PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label="Wallets"
        className={wallets.length === 0 ? undefined : 'w-48 p-1.5'}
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
          <ul className="flex flex-col gap-1">
            {wallets.map((candidate) => (
              <li key={walletKey(candidate)}>
                <ConnectButton
                  wallet={candidate}
                  label="Connect"
                  attempt={attempt}
                  onConnect={connect}
                />
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
