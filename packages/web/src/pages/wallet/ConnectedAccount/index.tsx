import React, { Suspense, useId } from 'react';
import {
  accountAddress,
  type UiWallet,
  type UiWalletAccount,
} from '../../../lib/wallet/client';
import { LoadBoundary } from '../../../components/LoadBoundary';
import { AccountSummary } from '../../../features/account/components/AccountSummary';
import { RecentTransactions } from '../../../features/account/components/RecentTransactions';
import { Tokens } from '../../../features/account/components/Tokens';
import { SignMessage } from '../../../features/sign/components/SignMessage';
import { SendSolButton } from '../../../features/transfer/components/SendSolButton';
import { SendTokenButton } from '../../../features/transfer/components/SendTokenButton';

interface ConnectedAccountProps {
  account: UiWalletAccount;
  wallet: UiWallet;
}

// Each part that holds state is keyed by the address, so another account
// starts with every dialog closed and without the last signature.
export function ConnectedAccount({
  account,
  wallet,
}: ConnectedAccountProps): React.JSX.Element {
  const tokensHeading = useId();
  const signHeading = useId();
  const transactionsHeading = useId();

  return (
    <>
      <AccountSummary
        account={account}
        wallet={wallet}
        sendButton={<SendSolButton key={account.address} account={account} />}
      />

      <section aria-labelledby={tokensHeading}>
        <h2 id={tokensHeading}>Tokens</h2>
        <LoadBoundary
          message="Could not load the tokens"
          resetKeys={[account.address]}
        >
          <Suspense fallback="Loading…">
            <Tokens
              key={account.address}
              account={account}
              renderSendButton={(holding, label) => (
                <SendTokenButton
                  account={account}
                  holding={holding}
                  label={label}
                />
              )}
            />
          </Suspense>
        </LoadBoundary>
      </section>

      <section aria-labelledby={signHeading}>
        <h2 id={signHeading}>Sign a message</h2>
        <SignMessage key={account.address} account={account} />
      </section>

      <section aria-labelledby={transactionsHeading}>
        <h2 id={transactionsHeading}>Recent transactions</h2>
        <LoadBoundary
          message="Could not load the transactions"
          resetKeys={[account.address]}
        >
          <Suspense fallback="Loading…">
            <RecentTransactions address={accountAddress(account)} />
          </Suspense>
        </LoadBoundary>
      </section>
    </>
  );
}
