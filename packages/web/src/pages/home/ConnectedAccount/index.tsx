import { Suspense } from 'react';
import {
  accountAddress,
  type UiWallet,
  type UiWalletAccount,
} from '../../../lib/wallet/client';
import { LoadBoundary } from '../../../components/LoadBoundary';
import { SectionCard } from '../../../components/SectionCard';
import { AccountSummary } from '../../../features/account/components/AccountSummary';
import { RecentTransactions } from '../../../features/account/components/RecentTransactions';
import { Tokens } from '../../../features/account/components/Tokens';
import { SignMessage } from '../../../features/sign/components/SignMessage';
import { Send } from '../../../features/transfer/components/Send';

interface ConnectedAccountProps {
  account: UiWalletAccount;
  wallet: UiWallet;
}

// Each part that holds state is keyed by the address, so another account
// starts with empty forms and without the last signature or send.
export function ConnectedAccount({ account, wallet }: ConnectedAccountProps) {
  return (
    <>
      <AccountSummary account={account} wallet={wallet} />

      <SectionCard title="Send">
        <Send key={account.address} account={account} />
      </SectionCard>

      <SectionCard title="Sign a message">
        <SignMessage key={account.address} account={account} />
      </SectionCard>

      <SectionCard title="Tokens">
        <LoadBoundary
          message="Could not load the tokens"
          resetKeys={[account.address]}
        >
          <Suspense fallback="Loading…">
            <Tokens account={account} />
          </Suspense>
        </LoadBoundary>
      </SectionCard>

      <SectionCard title="Recent transactions">
        <LoadBoundary
          message="Could not load the transactions"
          resetKeys={[account.address]}
        >
          <Suspense fallback="Loading…">
            <RecentTransactions address={accountAddress(account)} />
          </Suspense>
        </LoadBoundary>
      </SectionCard>
    </>
  );
}
