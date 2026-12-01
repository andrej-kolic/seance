import React, { Suspense } from 'react';
import type { UiWallet, UiWalletAccount } from '@wallet-standard/react';
import { useDisconnectWallet } from './hooks/use-disconnect-wallet';
import { Balance } from './Balance';

type ConnectedAccountProps = {
  account: UiWalletAccount;
  wallet: UiWallet;
  onDisconnected: () => void;
};

export function ConnectedAccount({
  account,
  wallet,
  onDisconnected,
}: ConnectedAccountProps): React.JSX.Element {
  const { error, disconnectAction, isDisconnecting } = useDisconnectWallet(
    wallet,
    onDisconnected,
  );

  return (
    <>
      <dl className="WalletPage__account">
        <dt>Wallet</dt>
        <dd>{wallet.name}</dd>
        <dt>Address</dt>
        <dd className="WalletPage__address">{account.address}</dd>
        <dt>Balance</dt>
        <dd>
          <Suspense fallback="Loading…">
            <Balance address={account.address} />
          </Suspense>
        </dd>
      </dl>
      <form action={disconnectAction}>
        <button type="submit" disabled={isDisconnecting}>
          Disconnect
        </button>
        {error && <p role="alert">Could not disconnect: {error}</p>}
      </form>
    </>
  );
}
