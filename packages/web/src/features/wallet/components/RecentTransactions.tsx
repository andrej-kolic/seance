import React from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { explorerTransactionUrl } from '@repo/core';
import { recentTransactionsQueryOptions } from '../queries';
import { shortenSignature } from '../signature';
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

type RecentTransactionsProps = { address: string };

// A failed load shows LoadBoundary's message; its "Try again" loads again.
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
            {shortenSignature(signature)}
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
