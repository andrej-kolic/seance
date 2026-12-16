import { Suspense } from 'react';
import {
  accountAddress,
  type UiWallet,
  type UiWalletAccount,
} from '../../../../lib/wallet/client';
import { LoadBoundary } from '../../../../components/LoadBoundary';
import { Balance } from '../Balance';
import { FaucetLink } from '../FaucetLink';
import { accountSummaryClass } from '../../account-summary-class';

interface AccountSummaryProps {
  account: UiWalletAccount;
  wallet: UiWallet;
}

/**
 * The connected account's wallet name, address and balance and, off mainnet,
 * a link to the faucet. A balance that fails to load shows its error in its
 * place, and the other rows stay.
 */
export function AccountSummary({ account, wallet }: AccountSummaryProps) {
  const owner = accountAddress(account);

  return (
    <dl className={accountSummaryClass}>
      <dt>Wallet</dt>
      <dd>{wallet.name}</dd>
      <dt>Address</dt>
      <dd className="font-mono wrap-anywhere">{account.address}</dd>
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
  );
}
