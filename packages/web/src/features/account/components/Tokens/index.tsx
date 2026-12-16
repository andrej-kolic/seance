import { useSuspenseQuery } from '@tanstack/react-query';
import {
  explorerAddressUrl,
  tokenAmountToString,
  accountQueries,
} from '@repo/core';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from '@repo/ui';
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
    <ItemGroup>
      {tokens.map((holding) => {
        const { source, mint, info } = holding;
        const label = info?.name ?? shortenBase58(mint);
        const logoSrc = tokenLogoSrc(info?.logo);
        return (
          <Item key={source} render={<li />} variant="outline" size="sm">
            {logoSrc && (
              <ItemMedia>
                <img src={logoSrc} alt="" width={20} height={20} />
              </ItemMedia>
            )}
            <ItemContent>
              <ItemTitle>
                <a
                  className={info ? undefined : 'font-mono'}
                  href={explorerAddressUrl(connection.network, mint)}
                  title={mint}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {label}
                </a>
              </ItemTitle>
            </ItemContent>
            <ItemActions className="wrap-anywhere">
              {tokenAmountToString(holding)}
              {info && ` ${info.symbol}`}
            </ItemActions>
          </Item>
        );
      })}
    </ItemGroup>
  );
}
