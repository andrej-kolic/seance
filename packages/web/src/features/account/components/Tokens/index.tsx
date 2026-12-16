import { useSuspenseQuery } from '@tanstack/react-query';
import {
  explorerAddressUrl,
  tokenAmountToString,
  accountQueries,
} from '@repo/core';
import {
  accountAddress,
  type UiWalletAccount,
} from '../../../../lib/wallet/client';
import { shortenBase58 } from '../../../../utils/base58';
import { tokenLogoSrc } from '../../token-logo';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';

interface TokensProps {
  account: UiWalletAccount;
}

// Shows one row per token that the account holds: its logo and name, linked
// to Explorer, its amount in whole tokens with its symbol, such as
// "USD Coin 12.5 USDC". A token that has no `info`, because the app doesn't
// know it, shows its shortened mint and a bare amount, such as "Es9v…wNYB 0".
// While the tokens load, the component suspends, and when loading fails, it
// throws, so it needs a Suspense boundary and an error boundary around it.
export function Tokens({ account }: TokensProps) {
  const { connection } = useWalletClient();
  const { data: tokens } = useSuspenseQuery(
    accountQueries.tokens(connection, accountAddress(account)),
  );

  if (tokens.length === 0) return <p>No SPL tokens yet.</p>;

  return (
    <ul className="space-y-2">
      {tokens.map((holding) => {
        const { source, mint, info } = holding;
        const label = info?.name ?? shortenBase58(mint);
        const logoSrc = tokenLogoSrc(info?.logo);
        return (
          <li key={source} className="flex flex-wrap gap-x-4 gap-y-2">
            <a
              className={info ? 'inline-flex items-center gap-2' : 'font-mono'}
              href={explorerAddressUrl(connection.network, mint)}
              title={mint}
              target="_blank"
              rel="noopener noreferrer"
            >
              {logoSrc && <img src={logoSrc} alt="" width={20} height={20} />}
              {label}
            </a>
            <span className="wrap-anywhere">
              {tokenAmountToString(holding)}
              {info && ` ${info.symbol}`}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
