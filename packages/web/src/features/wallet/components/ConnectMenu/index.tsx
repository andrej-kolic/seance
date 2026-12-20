import { ExternalLink } from 'lucide-react';
import { useWallets } from '@solana/kit-plugin-wallet/react';
import { Button, Popover, PopoverContent, PopoverTrigger } from '@repo/ui';
import { useConnectWallet } from '../../../../lib/wallet/hooks/use-connect-wallet';
import { DEMO_SITE_URL } from '../../../../config/demo-site';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';
import { useSelectedConnection } from '../../../../lib/wallet/network';
import { walletKey } from '../../wallet-key';
import { ConnectButton } from '../ConnectButton';

interface ConnectMenuProps {
  /** The button's text, such as `Connect wallet`; default `Connect`. */
  label?: string;
  /**
   * The edge of the button the menu lines up with; default `start`. A button
   * at the right edge of the header or a card passes `end`, so the menu stays
   * inside that edge.
   */
  align?: 'start' | 'end';
}

/**
 * Links to the development site, whose Demo wallet needs no extension. Shown
 * only on a real network: on a mocked one the menu already lists that wallet.
 */
function DemoSiteLink() {
  return (
    <a
      href={DEMO_SITE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-sm whitespace-nowrap text-muted-foreground no-underline hover:text-foreground hover:underline"
    >
      No wallet? Try the demo
      <ExternalLink aria-hidden="true" className="size-3.5" />
    </a>
  );
}

/**
 * A Connect button that opens a menu of the installed wallets, such as
 * "Connect Phantom" and "Connect Demo wallet", or a link to install Phantom
 * when there is none. On a real network it also links to the development
 * site's Demo wallet. The header shows one; the dashboard, before a wallet
 * connects, shows one labelled "Connect wallet" in the balance card and in
 * place of each form's button.
 */
export function ConnectMenu({
  label = 'Connect',
  align = 'start',
}: ConnectMenuProps) {
  const walletClient = useWalletClient();
  const wallets = useWallets(walletClient);
  // Here, not in the row: a wallet may refuse after the menu closes, and the
  // reason must still show when it opens again.
  const { attempt, connect, dismissError } = useConnectWallet();
  const { mocked } = useSelectedConnection();

  return (
    <Popover
      onOpenChange={(open) => {
        if (!open) dismissError();
      }}
    >
      <PopoverTrigger render={<Button />}>{label}</PopoverTrigger>
      <PopoverContent
        align={align}
        aria-label="Wallets"
        className={wallets.length === 0 ? undefined : 'w-56 p-1.5'}
      >
        {wallets.length === 0 ? (
          <>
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
            {!mocked && (
              <p className="mt-2">
                <DemoSiteLink />
              </p>
            )}
          </>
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
            {!mocked && (
              <li className="border-t px-3 pt-2 pb-1">
                <DemoSiteLink />
              </li>
            )}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
