import React from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import {
  walletQueries,
  explorerAddressUrl,
  tokenAmountToString,
  type TokenHolding,
} from '@repo/core';
import {
  accountAddress,
  type UiWalletAccount,
} from '../../../../lib/wallet/client';
import { shortenBase58 } from '../../../../utils/base58';
import { tokenLogoSrc } from '../../token-logo';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';
import './styles.css';

interface TokensProps {
  account: UiWalletAccount;
  /**
   * Ends each row, such as with a Send button; `label` is the token's name as
   * the row shows it, such as `USD Coin`. A function, because the page that
   * passes it has no tokens to build one button per row from.
   */
  renderSendButton: (holding: TokenHolding, label: string) => React.ReactNode;
}

// Shows one row per token that the account holds: its logo and name, linked
// to Explorer, its amount in whole tokens with its symbol, such as
// "USD Coin 12.5 USDC", and what `renderSendButton` returns for it. A token
// that has no `info`, because the app doesn't know it, shows its shortened
// mint and a bare amount, such as "Es9v…wNYB 0". While the tokens load, the
// component suspends, and when loading fails, it throws, so it needs a
// Suspense boundary and an error boundary around it.
export function Tokens({
  account,
  renderSendButton,
}: TokensProps): React.JSX.Element {
  const { network, rpcUrl } = useWalletClient();
  const { data: tokens } = useSuspenseQuery(
    walletQueries.tokens(network, rpcUrl, accountAddress(account)),
  );

  if (tokens.length === 0) return <p>No SPL tokens yet.</p>;

  return (
    <ul className="Tokens">
      {tokens.map((holding) => {
        const { source, mint, info } = holding;
        const label = info?.name ?? shortenBase58(mint);
        const logoSrc = tokenLogoSrc(info?.logo);
        return (
          <li key={source}>
            <a
              className={info ? 'Tokens__token' : 'Tokens__mint'}
              href={explorerAddressUrl(network, mint)}
              title={mint}
              target="_blank"
              rel="noopener noreferrer"
            >
              {logoSrc && <img src={logoSrc} alt="" width={20} height={20} />}
              {label}
            </a>
            <span className="Tokens__amount">
              {tokenAmountToString(holding)}
              {info && ` ${info.symbol}`}
            </span>
            {renderSendButton(holding, label)}
          </li>
        );
      })}
    </ul>
  );
}
