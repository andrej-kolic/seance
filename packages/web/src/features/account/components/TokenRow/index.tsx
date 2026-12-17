import {
  explorerAddressUrl,
  tokenAmountToString,
  type TokenHolding,
} from '@repo/core';
import { TableCell, TableRow } from '@repo/ui';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';
import { shortenBase58 } from '../../../../utils/base58';
import { TokenLogo } from '../TokenLogo';

interface TokenRowProps {
  holding: TokenHolding;
}

/**
 * One token as a table row: its logo and name, linked to Explorer, then its
 * amount in whole tokens with its symbol, such as "USD Coin" and "12.5 USDC".
 * A token that has no `info`, because the app doesn't know it, shows its
 * shortened mint, a letter for a logo and a bare amount, such as
 * "Es9v…wNYB" and "0".
 */
export function TokenRow({ holding }: TokenRowProps) {
  const { connection } = useWalletClient();
  const { mint, info } = holding;

  return (
    <TableRow>
      <TableCell>
        <span className="flex items-center gap-2">
          <TokenLogo logo={info?.logo} name={info?.symbol ?? mint} />
          <a
            className={info ? undefined : 'font-mono'}
            href={explorerAddressUrl(connection.network, mint)}
            title={mint}
            target="_blank"
            rel="noopener noreferrer"
          >
            {info?.name ?? shortenBase58(mint)}
          </a>
        </span>
      </TableCell>
      <TableCell className="text-right wrap-anywhere whitespace-normal">
        {tokenAmountToString(holding)}
        {info && ` ${info.symbol}`}
      </TableCell>
    </TableRow>
  );
}
