/**
 * Dashboard (`/`): the address, balance, tokens and recent transactions of
 * the wallet connected in the header, on the network picked there; it signs
 * a message and sends SOL and tokens from it. On devnet and testnet it links
 * to the web faucet for SOL. Before a wallet connects, it shows a short intro
 * and the same sections with their fields disabled, and a "Connect wallet"
 * button in the balance card and in place of each form's button.
 */

import {
  useConnectedWallet,
  useWalletStatus,
} from '@solana/kit-plugin-wallet/react';
import { useWalletClient } from '../../lib/wallet/hooks/use-wallet-client';
import { ConnectedAccount } from './ConnectedAccount';
import { DisconnectedAccount } from './DisconnectedAccount';

const REPO_URL = 'https://github.com/andrej-kolic/seance';

export function HomePage() {
  const walletClient = useWalletClient();
  const status = useWalletStatus(walletClient);
  const connected = useConnectedWallet(walletClient);

  return (
    <section
      className="space-y-6"
      aria-label="Dashboard"
      data-testid="home-page"
    >
      <h1>Dashboard</h1>
      {/* The header's wallet menu shows the wait for a saved wallet. */}
      {status === 'pending' || status === 'reconnecting' ? null : connected ? (
        <ConnectedAccount
          account={connected.account}
          walletName={connected.wallet.name}
        />
      ) : (
        <>
          <p>
            Séance is a Solana wallet dashboard: connect Phantom to see your
            balance, tokens and recent transactions, send SOL and tokens, and
            sign a message. The{' '}
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
              source
            </a>{' '}
            and its{' '}
            <a
              href={`${REPO_URL}/tree/main/docs/decisions`}
              target="_blank"
              rel="noopener noreferrer"
            >
              decision records
            </a>{' '}
            are on GitHub. No Phantom? The{' '}
            <a href="https://seance-dev.andrejkolic.com">development site</a>{' '}
            has a demo wallet and fake data.
          </p>
          <DisconnectedAccount />
        </>
      )}
    </section>
  );
}
