import React from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import type { Address } from '@solana/kit';
import { walletQueries, explorerTransactionUrl } from '@repo/core';
import { shortenBase58 } from '../../../../utils/base58';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';
import './styles.css';

const timeFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

// Milliseconds since 1970.
interface TransactionTimeProps {
  time: number;
}

function TransactionTime({ time }: TransactionTimeProps): React.JSX.Element {
  return (
    <time dateTime={new Date(time).toISOString()}>
      {timeFormat.format(time)}
    </time>
  );
}

interface RecentTransactionsProps {
  address: Address;
}

// Shows the account's newest transactions, one row each: its signature,
// linked to Explorer, a "failed" mark when it failed, and its time, such as
// "5VER…kQUW failed Dec 3, 2025, 10:00 AM". While the transactions load, the
// component suspends, and when loading fails, it throws, so it needs a
// Suspense boundary and an error boundary around it.
export function RecentTransactions({
  address,
}: RecentTransactionsProps): React.JSX.Element {
  const { network, rpcUrl } = useWalletClient();
  const { data: transactions } = useSuspenseQuery(
    walletQueries.recentTransactions(network, rpcUrl, address),
  );

  if (transactions.length === 0) return <p>No transactions yet.</p>;

  return (
    <ol className="RecentTransactions">
      {transactions.map(({ signature, time, failed }) => (
        <li key={signature}>
          <a
            className="RecentTransactions__signature"
            href={explorerTransactionUrl(network, signature)}
            title={signature}
            target="_blank"
            rel="noopener noreferrer"
          >
            {shortenBase58(signature)}
          </a>
          {failed && <span className="RecentTransactions__failed">failed</span>}
          {time === null ? (
            <span>time unknown</span>
          ) : (
            <TransactionTime time={time} />
          )}
        </li>
      ))}
    </ol>
  );
}
