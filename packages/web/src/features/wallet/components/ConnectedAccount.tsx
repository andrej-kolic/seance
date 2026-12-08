import React, { Suspense, useId } from 'react';
import { accountAddress, type UiWallet, type UiWalletAccount } from '../client';
import { Balance } from './Balance';
import { FaucetLink } from './FaucetLink';
import { LoadBoundary } from './LoadBoundary';
import { RecentTransactions } from './RecentTransactions';
import { SendSol } from './SendSol';
import { SignMessage } from './SignMessage';
import { Tokens } from './Tokens';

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
  const tokensHeading = useId();
  const signHeading = useId();
  const sendHeading = useId();
  const transactionsHeading = useId();
  const owner = accountAddress(account);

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
              <Balance address={owner} />
            </Suspense>
          </LoadBoundary>
        </dd>
        <FaucetLink address={owner} />
      </dl>

      <section aria-labelledby={tokensHeading}>
        <h2 id={tokensHeading}>Tokens</h2>
        <LoadBoundary
          message="Could not load the tokens"
          resetKeys={[account.address]}
        >
          <Suspense fallback="Loading…">
            {/* Keyed, so another account starts with every form closed. */}
            <Tokens key={account.address} account={account} />
          </Suspense>
        </LoadBoundary>
      </section>

      <section aria-labelledby={signHeading}>
        <h2 id={signHeading}>Sign a message</h2>
        {/* Keyed, so another account starts without the last signature. */}
        <SignMessage key={account.address} account={account} />
      </section>

      <section aria-labelledby={sendHeading}>
        <h2 id={sendHeading}>Send SOL</h2>
        {/* Keyed, so another account starts without the last send. */}
        <SendSol key={account.address} account={account} />
      </section>

      <section aria-labelledby={transactionsHeading}>
        <h2 id={transactionsHeading}>Recent transactions</h2>
        <LoadBoundary
          message="Could not load the transactions"
          resetKeys={[account.address]}
        >
          <Suspense fallback="Loading…">
            <RecentTransactions address={owner} />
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
