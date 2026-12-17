import { Suspense } from 'react';
import { Link } from '@tanstack/react-router';
import {
  accountAddress,
  type UiWalletAccount,
} from '../../../lib/wallet/client';
import { LoadBoundary } from '../../../components/LoadBoundary';
import { SectionCard } from '../../../components/SectionCard';
import { Balance } from '../../../features/account/components/Balance';
import { BalanceCard } from '../../../features/account/components/BalanceCard';
import { FaucetLink } from '../../../features/account/components/FaucetLink';
import { RecentTransactions } from '../../../features/account/components/RecentTransactions';
import { RecentTransactionsSkeleton } from '../../../features/account/components/RecentTransactionsSkeleton';
import { Tokens } from '../../../features/account/components/Tokens';
import { TokensSkeleton } from '../../../features/account/components/TokensSkeleton';
import { SignMessage } from '../../../features/sign/components/SignMessage';
import { Send } from '../../../features/transfer/components/Send';
import { DashboardLayout } from '../DashboardLayout';

interface ConnectedAccountProps {
  account: UiWalletAccount;
  walletName: string;
}

// Each part that holds state is keyed by the address, so another account
// starts with empty forms and without the last signature or send. Signing is
// keyed by the wallet too: two wallets may hold the same address, and one's
// refusal must not show for the other.
export function ConnectedAccount({
  account,
  walletName,
}: ConnectedAccountProps) {
  const owner = accountAddress(account);

  return (
    <DashboardLayout
      summary={
        <BalanceCard
          balance={
            <LoadBoundary
              message="Could not load the balance"
              resetKeys={[account.address]}
            >
              <Suspense fallback="Loading…">
                <Balance address={owner} />
              </Suspense>
            </LoadBoundary>
          }
          account={
            <span className="font-mono wrap-anywhere">{account.address}</span>
          }
          action={<FaucetLink address={owner} />}
        />
      }
      actions={
        <>
          <SectionCard title="Send">
            <Send key={account.address} account={account} />
          </SectionCard>
          <SectionCard title="Sign a message">
            <SignMessage
              key={`${walletName}:${account.address}`}
              account={account}
            />
          </SectionCard>
        </>
      }
      activity={
        <>
          <SectionCard
            title="Tokens"
            action={
              <Link
                to="/tokens"
                className="text-sm"
                aria-label="View all tokens"
              >
                View all
              </Link>
            }
          >
            <LoadBoundary
              message="Could not load the tokens"
              resetKeys={[account.address]}
            >
              <Suspense fallback={<TokensSkeleton />}>
                <Tokens account={account} />
              </Suspense>
            </LoadBoundary>
          </SectionCard>
          <SectionCard
            title="Recent transactions"
            action={
              <Link
                to="/transactions"
                className="text-sm"
                aria-label="View all transactions"
              >
                View all
              </Link>
            }
          >
            <LoadBoundary
              message="Could not load the transactions"
              resetKeys={[account.address]}
            >
              <Suspense fallback={<RecentTransactionsSkeleton />}>
                <RecentTransactions address={owner} />
              </Suspense>
            </LoadBoundary>
          </SectionCard>
        </>
      }
    />
  );
}
