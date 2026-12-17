import { useSuspenseQuery } from '@tanstack/react-query';
import { accountQueries } from '@repo/core';
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@repo/ui';
import {
  accountAddress,
  type UiWalletAccount,
} from '../../../../lib/wallet/client';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';
import { TokenRow } from '../TokenRow';

interface TokenTableProps {
  account: UiWalletAccount;
}

// Shows every token the account holds as a table with a "Token" and an
// "Amount" header, one `TokenRow` each. The RPC returns them all in one reply,
// so there is nothing to page through. It reads the dashboard's query, so the
// rows are already loaded when it opens from there. While the tokens load,
// the component suspends, and when loading fails, it throws, so it needs a
// Suspense boundary and an error boundary around it.
export function TokenTable({ account }: TokenTableProps) {
  const { connection } = useWalletClient();
  const { data: tokens } = useSuspenseQuery(
    accountQueries.tokens(connection, accountAddress(account)),
  );

  if (tokens.length === 0) return <p>No SPL tokens yet.</p>;

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Token</TableHead>
          <TableHead className="text-right">Amount</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {tokens.map((holding) => (
          <TokenRow key={holding.source} holding={holding} />
        ))}
      </TableBody>
    </Table>
  );
}
