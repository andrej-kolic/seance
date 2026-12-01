import React from 'react';
import { useWalletSelection } from './hooks/use-wallet-selection';
import { ConnectButton } from './ConnectButton';
import { ConnectedAccount } from './ConnectedAccount';

export function WalletPanel(): React.JSX.Element {
  const { account, wallet, wallets, selectAccount } = useWalletSelection();

  if (account && wallet) {
    return (
      <ConnectedAccount
        account={account}
        wallet={wallet}
        onDisconnected={() => selectAccount(undefined)}
      />
    );
  }

  if (wallets.length === 0) {
    return (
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
    );
  }

  return (
    <ul className="WalletPage__wallets">
      {wallets.map((candidate) => (
        <li key={candidate.name}>
          <ConnectButton wallet={candidate} onConnected={selectAccount} />
        </li>
      ))}
    </ul>
  );
}
