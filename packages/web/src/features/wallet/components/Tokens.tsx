import React from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { explorerAddressUrl } from '@repo/core';
import { shortenBase58 } from '../base58';
import { tokensQueryOptions } from '../queries';
import { useWalletClient } from './WalletClientProvider';

type TokensProps = { address: string };

// Shows one row per token that the account holds: its mint, linked to
// Explorer, and its amount in whole tokens, such as "4zMM…ncDU 12.5". The RPC
// gives no token names, so the mint is the only label a token has. While the
// tokens load, the component suspends, and when loading fails, it throws, so
// it needs a Suspense boundary and an error boundary around it.
export function Tokens({ address }: TokensProps): React.JSX.Element {
  const { network, rpcUrl } = useWalletClient();
  const { data: tokens } = useSuspenseQuery(
    tokensQueryOptions(network, rpcUrl, address),
  );

  if (tokens.length === 0) return <p>No SPL tokens yet.</p>;

  return (
    <ul className="WalletPage__tokens">
      {tokens.map(({ pubkey, account }) => {
        const { mint, tokenAmount } = account.data.parsed.info;
        return (
          <li key={pubkey}>
            <a
              className="WalletPage__mint"
              href={explorerAddressUrl(network, mint)}
              title={mint}
              target="_blank"
              rel="noopener noreferrer"
            >
              {shortenBase58(mint)}
            </a>
            <span className="WalletPage__amount">
              {tokenAmount.uiAmountString}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
