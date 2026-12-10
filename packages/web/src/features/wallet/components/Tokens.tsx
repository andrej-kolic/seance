import React, { useState } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import {
  walletQueries,
  explorerAddressUrl,
  hasTokensToSend,
  tokenAmountToString,
} from '@repo/core';
import {
  accountAddress,
  type UiWalletAccount,
} from '../../../lib/wallet/client';
import { shortenBase58 } from '../base58';
import { tokenLogoSrc } from '../token-logo';
import { SendToken } from './SendToken';
import { useWalletClient } from '../../../lib/wallet/hooks/use-wallet-client';

type TokensProps = { account: UiWalletAccount };

// Shows one row per token that the account holds: its logo and name, linked
// to Explorer, its amount in whole tokens with its symbol, such as
// "USD Coin 12.5 USDC", and, unless the amount is 0, a Send button that opens
// the send form under the row, one row at a time. A token that has no
// `info`, because the app doesn't know it, shows its shortened mint and a
// bare amount, such as "Es9v…wNYB 0". An open form keeps its Cancel button
// after a send empties the token. While the tokens load, the component
// suspends, and when loading fails, it throws, so it needs a Suspense
// boundary and an error boundary around it.
export function Tokens({ account }: TokensProps): React.JSX.Element {
  const { network, rpcUrl } = useWalletClient();
  const { data: tokens } = useSuspenseQuery(
    walletQueries.tokens(network, rpcUrl, accountAddress(account)),
  );
  // The address of the token account whose send form is open.
  const [sendingFrom, setSendingFrom] = useState<string | null>(null);

  if (tokens.length === 0) return <p>No SPL tokens yet.</p>;

  return (
    <ul className="WalletPanel__tokens">
      {tokens.map((holding) => {
        const { source, mint, info } = holding;
        const label = info?.name ?? shortenBase58(mint);
        const logoSrc = tokenLogoSrc(info?.logo);
        const isOpen = sendingFrom === source;
        return (
          <li key={source}>
            <a
              className={info ? 'WalletPanel__token' : 'WalletPanel__mint'}
              href={explorerAddressUrl(network, mint)}
              title={mint}
              target="_blank"
              rel="noopener noreferrer"
            >
              {logoSrc && <img src={logoSrc} alt="" width={20} height={20} />}
              {label}
            </a>
            <span className="WalletPanel__amount">
              {tokenAmountToString(holding)}
              {info && ` ${info.symbol}`}
            </span>
            {(isOpen || hasTokensToSend(holding)) && (
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setSendingFrom(isOpen ? null : source)}
              >
                {isOpen ? 'Cancel' : 'Send'}
              </button>
            )}
            {isOpen && (
              <SendToken account={account} holding={holding} label={label} />
            )}
          </li>
        );
      })}
    </ul>
  );
}
