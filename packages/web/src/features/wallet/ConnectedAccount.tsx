import React, { Suspense } from 'react';
import type { UiWallet, UiWalletAccount } from './client';
import { Balance } from './Balance';
import { BalanceBoundary } from './BalanceBoundary';

type ConnectedAccountProps = {
  account: UiWalletAccount;
  wallet: UiWallet;
  disconnectAction: () => void;
  isDisconnecting: boolean;
};

export function ConnectedAccount({
  account,
  wallet,
  disconnectAction,
  isDisconnecting,
}: ConnectedAccountProps): React.JSX.Element {
  return (
    <>
      <dl className="WalletPage__account">
        <dt>Wallet</dt>
        <dd>{wallet.name}</dd>
        <dt>Address</dt>
        <dd className="WalletPage__address">{account.address}</dd>
        <dt>Balance</dt>
        <dd>
          <BalanceBoundary>
            <Suspense fallback="Loading…">
              <Balance address={account.address} />
            </Suspense>
          </BalanceBoundary>
        </dd>
      </dl>
      <form action={disconnectAction}>
        <button type="submit" disabled={isDisconnecting}>
          Disconnect
        </button>
      </form>
    </>
  );
}
