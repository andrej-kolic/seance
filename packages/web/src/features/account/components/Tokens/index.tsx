import { useSuspenseQuery } from '@tanstack/react-query';
import { accountQueries } from '@repo/core';
import { Table, TableBody } from '@repo/ui';
import {
  accountAddress,
  type UiWalletAccount,
} from '../../../../lib/wallet/client';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';
import { SHOWN_TOKENS } from '../../token-rows';
import { TokenRow } from '../TokenRow';

interface TokensProps {
  account: UiWalletAccount;
}

// Shows the first 5 tokens the account holds, in the order `getTokenHoldings`
// sorts them, as a table without a header, one `TokenRow` each; the tokens
// page lists them all. While the tokens load, the component suspends, and
// when loading fails, it throws, so it needs a Suspense boundary and an error
// boundary around it.
export function Tokens({ account }: TokensProps) {
  const { connection } = useWalletClient();
  const { data: tokens } = useSuspenseQuery(
    accountQueries.tokens(connection, accountAddress(account)),
  );

  if (tokens.length === 0) return <p>No SPL tokens yet.</p>;

  return (
    <Table>
      <TableBody>
        {tokens.slice(0, SHOWN_TOKENS).map((holding) => (
          <TokenRow key={holding.source} holding={holding} />
        ))}
      </TableBody>
    </Table>
  );
}
