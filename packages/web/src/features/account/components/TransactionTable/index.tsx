import { useQuery, useSuspenseInfiniteQuery } from '@tanstack/react-query';
import type { Address } from '@solana/kit';
import {
  accountQueries,
  explorerTransactionUrl,
  type RecentTransaction,
} from '@repo/core';
import {
  Button,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@repo/ui';
import { buttonVariants } from '@repo/ui/shadcn/button';
import { ExternalLink } from 'lucide-react';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';
import { shortenBase58 } from '../../../../utils/base58';
import { transferAction } from '../../transfer-text';
import { CopySignatureButton } from '../CopySignatureButton';
import { TransferAmount } from '../TransferAmount';
import { TransferIcon } from '../TransferIcon';

const dateFormat = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

interface TransactionRowProps {
  address: Address;
  transaction: RecentTransaction;
}

// One row: "Sent SOL", "9 Dec, 18:16", "-0.0041 SOL", "Success", and the
// shortened signature with a copy button and an Explorer link. While its
// details load, grey bars stand for the logo, "Sent SOL" and the amount, so
// the row doesn't read as a swap.
function TransactionRow({ address, transaction }: TransactionRowProps) {
  const { connection } = useWalletClient();
  const { signature, time, failed } = transaction;
  const {
    data: transfer,
    isError,
    isPending,
  } = useQuery(accountQueries.transfer(connection, address, signature));

  return (
    <TableRow aria-busy={isPending}>
      <TableCell>
        <span className="flex items-center gap-2">
          {isPending ? (
            <>
              <Skeleton className="size-8 shrink-0 rounded-full" />
              <Skeleton className="h-4 w-24">
                <span className="sr-only">Loading</span>
              </Skeleton>
            </>
          ) : (
            <>
              <TransferIcon transfer={transfer} />
              {transferAction(transfer)}
            </>
          )}
        </span>
      </TableCell>
      <TableCell>
        {time === null ? (
          'unknown'
        ) : (
          <time dateTime={new Date(time).toISOString()}>
            {dateFormat.format(time)}
          </time>
        )}
      </TableCell>
      <TableCell>
        {isPending ? (
          <Skeleton className="h-4 w-20" />
        ) : transfer ? (
          <TransferAmount transfer={transfer} />
        ) : (
          isError && 'unavailable'
        )}
      </TableCell>
      <TableCell className={failed ? 'text-destructive' : undefined}>
        {failed ? 'Failed' : 'Success'}
      </TableCell>
      <TableCell>
        <span className="flex items-center gap-1">
          <span className="font-mono" title={signature}>
            {shortenBase58(signature)}
          </span>
          <CopySignatureButton signature={signature} />
          <a
            className={buttonVariants({ variant: 'ghost', size: 'icon-xs' })}
            href={explorerTransactionUrl(connection.network, signature)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open in Explorer"
            title="Open in Explorer"
          >
            <ExternalLink />
          </a>
        </span>
      </TableCell>
    </TableRow>
  );
}

// The same transaction can end one page and start the next when two share a
// slot, so each shows once.
function uniqueBySignature(transactions: readonly RecentTransaction[]) {
  return [...new Map(transactions.map((row) => [row.signature, row])).values()];
}

interface TransactionTableProps {
  address: Address;
}

// Shows the account's transactions as a table, 5 at first, and a
// "Load more" button that adds the next 5 while there are more. It reads the
// dashboard's query, so its first rows are already loaded when it opens.
// While the first page loads, the component suspends, and when it fails, it
// throws, so it needs a Suspense boundary and an error boundary around it.
export function TransactionTable({ address }: TransactionTableProps) {
  const { connection } = useWalletClient();
  const {
    data,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
  } = useSuspenseInfiniteQuery(
    accountQueries.transactions(connection, address),
  );
  const transactions = uniqueBySignature(
    data.pages.flatMap((page) => page.transactions),
  );

  if (transactions.length === 0) return <p>No transactions yet.</p>;

  return (
    <div className="space-y-4">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Transaction</TableHead>
            <TableHead>Date</TableHead>
            <TableHead>Amount</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Signature</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {transactions.map((transaction) => (
            <TransactionRow
              key={transaction.signature}
              address={address}
              transaction={transaction}
            />
          ))}
        </TableBody>
      </Table>
      {isFetchNextPageError && (
        <p role="alert">Could not load more transactions.</p>
      )}
      {hasNextPage && (
        <Button
          variant="outline"
          disabled={isFetchingNextPage}
          onClick={() => void fetchNextPage()}
        >
          {isFetchingNextPage ? 'Loading…' : 'Load more'}
        </Button>
      )}
    </div>
  );
}
