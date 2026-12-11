import React, { Suspense } from 'react';
import {
  accountAddress,
  type UiWallet,
  type UiWalletAccount,
} from '../../../../lib/wallet/client';
import { LoadBoundary } from '../../../../components/LoadBoundary';
import { Balance } from '../Balance';
import { FaucetLink } from '../FaucetLink';
import './styles.css';

interface AccountSummaryProps {
  account: UiWalletAccount;
  wallet: UiWallet;
  /** Shown next to the balance, such as a Send SOL button. */
  sendButton: React.ReactNode;
}

/**
 * The connected account's wallet name, address, balance with `sendButton`
 * beside it, and, off mainnet, a link to the faucet. A balance that fails to
 * load shows its error in its place, and the other rows stay.
 */
export function AccountSummary({
  account,
  wallet,
  sendButton,
}: AccountSummaryProps): React.JSX.Element {
  const owner = accountAddress(account);

  return (
    <dl className="AccountSummary">
      <dt>Wallet</dt>
      <dd>{wallet.name}</dd>
      <dt>Address</dt>
      <dd className="AccountSummary__address">{account.address}</dd>
      <dt>Balance</dt>
      <dd className="AccountSummary__balance">
        <span>
          <LoadBoundary
            message="Could not load the balance"
            resetKeys={[account.address]}
          >
            <Suspense fallback="Loading…">
              <Balance address={owner} />
            </Suspense>
          </LoadBoundary>
        </span>
        {sendButton}
      </dd>
      <FaucetLink address={owner} />
    </dl>
  );
}
