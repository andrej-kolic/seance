import React from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import type { Address } from '@solana/kit';
import { explorerTransactionUrl } from '@repo/core';
import { recentTransactionsQueryOptions } from '../queries';
import { shortenBase58 } from '../base58';
import { useWalletClient } from './WalletClientProvider';

const timeFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

type BlockTimeProps = { seconds: bigint };

// A mobile client would repeat this and the `err` check: see
// `getRecentTransactions` in @repo/core.
function BlockTime({ seconds }: BlockTimeProps): React.JSX.Element {
  const time = new Date(Number(seconds) * 1000);
  return <time dateTime={time.toISOString()}>{timeFormat.format(time)}</time>;
}

type RecentTransactionsProps = { address: Address };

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
    recentTransactionsQueryOptions(network, rpcUrl, address),
  );

  if (transactions.length === 0) return <p>No transactions yet.</p>;

  return (
    <ol className="WalletPage__transactions">
      {transactions.map(({ signature, blockTime, err }) => (
        <li key={signature}>
          <a
            className="WalletPage__signature"
            href={explorerTransactionUrl(network, signature)}
            title={signature}
            target="_blank"
            rel="noopener noreferrer"
          >
            {shortenBase58(signature)}
          </a>
          {err !== null && <span className="WalletPage__failed">failed</span>}
          {blockTime === null ? (
            <span>time unknown</span>
          ) : (
            <BlockTime seconds={blockTime} />
          )}
        </li>
      ))}
    </ol>
  );
}
