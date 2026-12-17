import { TRANSACTION_PAGE_SIZE } from '@repo/core';
import {
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@repo/ui';

const COLUMNS = ['Transaction', 'Date', 'Amount', 'Status', 'Signature'];
const ROWS = Array.from({ length: TRANSACTION_PAGE_SIZE }, (_, row) => row);

/**
 * What `TransactionTable` shows while its first page loads: its header and 5
 * rows with a grey bar in each cell. Screen readers hear "Loading
 * transactions".
 */
export function TransactionTableSkeleton() {
  return (
    <Table aria-busy>
      <caption className="sr-only">Loading transactions</caption>
      <TableHeader>
        <TableRow>
          {COLUMNS.map((column) => (
            <TableHead key={column}>{column}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {ROWS.map((row) => (
          <TableRow key={row}>
            {COLUMNS.map((column) => (
              <TableCell key={column}>
                <Skeleton className="h-4 w-20" />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
