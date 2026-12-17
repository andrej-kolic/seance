import { useState } from 'react';
import { useQuery, useSuspenseInfiniteQuery } from '@tanstack/react-query';
import type { Address } from '@solana/kit';
import {
  accountQueries,
  explorerTransactionUrl,
  type RecentTransaction,
} from '@repo/core';
import { Skeleton, Table, TableBody, TableCell, TableRow } from '@repo/ui';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';
import { relativeTime } from '../../../../utils/relative-time';
import { transferTitle } from '../../transfer-text';
import { TransferAmount } from '../TransferAmount';
import { TransferIcon } from '../TransferIcon';

const fullTimeFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

interface TransactionRowProps {
  address: Address;
  transaction: RecentTransaction;
  /** The time "8d ago" counts from, in milliseconds since 1970. */
  now: number;
}

// One row: what the transaction did, linked to Explorer, how much, and when.
// Until its details load, the logo, title and amount are skeletons; if they
// fail, it says "Transaction".
function TransactionRow({ address, transaction, now }: TransactionRowProps) {
  const { connection } = useWalletClient();
  const { signature, time, failed } = transaction;
  const {
    data: transfer,
    isError,
    isPending,
  } = useQuery(accountQueries.transfer(connection, address, signature));

  return (
    <TableRow aria-busy={isPending}>
      <TableCell className="whitespace-normal">
        <span className="flex items-center gap-2">
          {isPending ? (
            <Skeleton className="size-8 shrink-0 rounded-full" />
          ) : (
            <TransferIcon transfer={transfer} />
          )}
          <a
            href={explorerTransactionUrl(connection.network, signature)}
            title={signature}
            target="_blank"
            rel="noopener noreferrer"
          >
            {isPending ? (
              <Skeleton className="h-4 w-32">
                <span className="sr-only">Loading</span>
              </Skeleton>
            ) : (
              transferTitle(transfer)
            )}
          </a>
          {failed && <span className="text-destructive">failed</span>}
        </span>
      </TableCell>
      <TableCell className="text-right">
        {isPending ? (
          <Skeleton className="ml-auto h-4 w-20" />
        ) : transfer ? (
          // One line, so an unknown token's amount such as "+1500000 gBxS…ULE5"
          // neither wraps the row nor widens the card much.
          <TransferAmount transfer={transfer} oneLine />
        ) : (
          isError && 'unavailable'
        )}
      </TableCell>
      <TableCell className="text-right text-muted-foreground">
        {time === null ? (
          'unknown'
        ) : (
          <time
            dateTime={new Date(time).toISOString()}
            title={fullTimeFormat.format(time)}
          >
            {relativeTime(time, now)}
          </time>
        )}
      </TableCell>
    </TableRow>
  );
}

interface RecentTransactionsProps {
  address: Address;
}

// Shows the account's 5 newest transactions as a table without a header,
// with fewer columns than the transactions page to fit the card: the logo of
// what it moved with a sent or received badge and "To 2GE1…Pyd9" linked
// to Explorer, with a "failed" mark when it failed; the amount
// ("+12.5 USDC"); and how long ago ("8d ago", the full date on hover). While
// the list loads, the component suspends, and when loading fails, it throws,
// so it needs a Suspense boundary and an error boundary around it.
export function RecentTransactions({ address }: RecentTransactionsProps) {
  const { connection } = useWalletClient();
  const { data } = useSuspenseInfiniteQuery(
    accountQueries.transactions(connection, address),
  );
  const transactions = data.pages[0]?.transactions ?? [];
  // Counts from when the list first showed, so a re-render never changes a
  // row's time on its own.
  const [now] = useState(Date.now);

  if (transactions.length === 0) return <p>No transactions yet.</p>;

  return (
    <Table>
      <TableBody>
        {transactions.map((transaction) => (
          <TransactionRow
            key={transaction.signature}
            address={address}
            transaction={transaction}
            now={now}
          />
        ))}
      </TableBody>
    </Table>
  );
}
