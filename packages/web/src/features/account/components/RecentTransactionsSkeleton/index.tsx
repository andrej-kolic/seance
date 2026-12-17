import { TRANSACTION_PAGE_SIZE } from '@repo/core';
import { Skeleton, Table, TableBody, TableCell, TableRow } from '@repo/ui';

const ROWS = Array.from({ length: TRANSACTION_PAGE_SIZE }, (_, row) => row);

/**
 * What `RecentTransactions` shows while its list loads: 5 rows of the same
 * shape, with a grey bar for each logo, title, amount and time. Screen readers
 * hear "Loading transactions".
 */
export function RecentTransactionsSkeleton() {
  return (
    <Table aria-busy>
      <caption className="sr-only">Loading transactions</caption>
      <TableBody>
        {ROWS.map((row) => (
          <TableRow key={row}>
            <TableCell>
              <span className="flex items-center gap-2">
                <Skeleton className="size-8 shrink-0 rounded-full" />
                <Skeleton className="h-4 w-32" />
              </span>
            </TableCell>
            <TableCell>
              <Skeleton className="ml-auto h-4 w-20" />
            </TableCell>
            <TableCell>
              <Skeleton className="ml-auto h-4 w-12" />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
