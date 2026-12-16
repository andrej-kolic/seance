import { useSuspenseQuery } from '@tanstack/react-query';
import type { Address } from '@solana/kit';
import { explorerTransactionUrl, accountQueries } from '@repo/core';
import { Item, ItemActions, ItemContent, ItemGroup, ItemTitle } from '@repo/ui';
import { shortenBase58 } from '../../../../utils/base58';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';

const timeFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

// Milliseconds since 1970.
interface TransactionTimeProps {
  time: number;
}

function TransactionTime({ time }: TransactionTimeProps) {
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
export function RecentTransactions({ address }: RecentTransactionsProps) {
  const { connection } = useWalletClient();
  const { data: transactions } = useSuspenseQuery(
    accountQueries.recentTransactions(connection, address),
  );

  if (transactions.length === 0) return <p>No transactions yet.</p>;

  return (
    <ItemGroup>
      {transactions.map(({ signature, time, failed }) => (
        <Item key={signature} render={<li />} variant="outline" size="sm">
          <ItemContent>
            <ItemTitle>
              <a
                className="font-mono"
                href={explorerTransactionUrl(connection.network, signature)}
                title={signature}
                target="_blank"
                rel="noopener noreferrer"
              >
                {shortenBase58(signature)}
              </a>
              {failed && <span className="text-destructive">failed</span>}
            </ItemTitle>
          </ItemContent>
          <ItemActions className="text-muted-foreground">
            {time === null ? (
              <span>time unknown</span>
            ) : (
              <TransactionTime time={time} />
            )}
          </ItemActions>
        </Item>
      ))}
    </ItemGroup>
  );
}
