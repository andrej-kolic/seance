import {
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@repo/ui';
import { SHOWN_TOKENS } from '../../token-rows';

const ROWS = Array.from({ length: SHOWN_TOKENS }, (_, row) => row);

interface TokensSkeletonProps {
  /** Shows the "Token" and "Amount" header, as `TokenTable` does. */
  header?: boolean;
}

/**
 * What `Tokens` and `TokenTable` show while the tokens load: 5 rows of the
 * same shape, with a grey bar for each logo, name and amount. Screen readers
 * hear "Loading tokens".
 */
export function TokensSkeleton({ header = false }: TokensSkeletonProps) {
  return (
    <Table aria-busy>
      <caption className="sr-only">Loading tokens</caption>
      {header && (
        <TableHeader>
          <TableRow>
            <TableHead>Token</TableHead>
            <TableHead className="text-right">Amount</TableHead>
          </TableRow>
        </TableHeader>
      )}
      <TableBody>
        {ROWS.map((row) => (
          <TableRow key={row}>
            <TableCell>
              <span className="flex items-center gap-2">
                <Skeleton className="size-8 shrink-0 rounded-full" />
                <Skeleton className="h-4 w-24" />
              </span>
            </TableCell>
            <TableCell>
              <Skeleton className="ml-auto h-4 w-16" />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
