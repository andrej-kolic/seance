import React, { Suspense, useId } from 'react';
import type { UiWallet, UiWalletAccount } from './client';
import { Balance } from './Balance';
import { LoadBoundary } from './LoadBoundary';
import { RecentTransactions } from './RecentTransactions';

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
  const transactionsHeading = useId();
  return (
    <>
      <dl className="WalletPage__account">
        <dt>Wallet</dt>
        <dd>{wallet.name}</dd>
        <dt>Address</dt>
        <dd className="WalletPage__address">{account.address}</dd>
        <dt>Balance</dt>
        <dd>
          <LoadBoundary
            message="Could not load the balance"
            resetKeys={[account.address]}
          >
            <Suspense fallback="Loading…">
              <Balance address={account.address} />
            </Suspense>
          </LoadBoundary>
        </dd>
      </dl>
      <section aria-labelledby={transactionsHeading}>
        <h2 id={transactionsHeading}>Recent transactions</h2>
        <LoadBoundary
          message="Could not load the transactions"
          resetKeys={[account.address]}
        >
          <Suspense fallback="Loading…">
            <RecentTransactions address={account.address} />
          </Suspense>
        </LoadBoundary>
      </section>
      <form action={disconnectAction}>
        <button type="submit" disabled={isDisconnecting}>
          Disconnect
        </button>
      </form>
    </>
  );
}
