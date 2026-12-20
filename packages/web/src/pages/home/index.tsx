/**
 * Dashboard (`/`): the address, balance, tokens and recent transactions of
 * the wallet connected in the header, on the network picked there; it signs
 * a message and sends SOL and tokens from it. On devnet and testnet it links
 * to the web faucet for SOL. Before a wallet connects, it shows a short intro
 * and the same sections with their fields disabled, and a "Connect wallet"
 * button in the balance card and in place of each form's button.
 */

import { Link } from '@tanstack/react-router';
import { ExternalLink } from 'lucide-react';
import {
  useConnectedWallet,
  useWalletStatus,
} from '@solana/kit-plugin-wallet/react';
import { DEMO_SITE_URL } from '../../config/demo-site';
import { useWalletClient } from '../../lib/wallet/hooks/use-wallet-client';
import { useSelectedConnection } from '../../lib/wallet/network';
import { ConnectedAccount } from './ConnectedAccount';
import { DisconnectedAccount } from './DisconnectedAccount';

const REPO_URL = 'https://github.com/andrej-kolic/seance';

export function HomePage() {
  const walletClient = useWalletClient();
  const status = useWalletStatus(walletClient);
  const connected = useConnectedWallet(walletClient);
  const { mocked } = useSelectedConnection();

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
          <div className="space-y-1">
            <p>
              Séance is a Solana wallet dashboard. It starts on devnet, where
              SOL is free test money.
            </p>
            {mocked ? (
              <p>Fake data: connect &ldquo;Demo wallet&rdquo; to try it.</p>
            ) : (
              <p>
                No wallet?{' '}
                <a
                  href={DEMO_SITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1"
                >
                  Try the demo with a built-in wallet and fake data
                  <ExternalLink aria-hidden="true" className="size-3.5" />
                </a>
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              How it&apos;s built: <Link to="/docs">Docs</Link> ·{' '}
              <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
                Source on GitHub
              </a>
            </p>
          </div>
          <DisconnectedAccount />
        </>
      )}
    </section>
  );
}
