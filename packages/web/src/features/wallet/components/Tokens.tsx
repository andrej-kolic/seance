import React, { useState } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { explorerAddressUrl, hasTokensToSend } from '@repo/core';
import { accountAddress, type UiWalletAccount } from '../client';
import { shortenBase58 } from '../base58';
import { tokensQueryOptions } from '../queries';
import { SendToken } from './SendToken';
import { useWalletClient } from './WalletClientProvider';

type TokensProps = { account: UiWalletAccount };

// Shows one row per token that the account holds: its mint, linked to
// Explorer, its amount in whole tokens, such as "4zMM…ncDU 12.5", and, unless
// the amount is 0, a Send button that opens the send form under the row, one
// row at a time. An open form keeps its Cancel button after a send empties
// the token. The RPC gives no token names, so the mint is the only label a
// token has. While the tokens load, the component suspends, and when loading
// fails, it throws, so it needs a Suspense boundary and an error boundary
// around it.
export function Tokens({ account }: TokensProps): React.JSX.Element {
  const { network, rpcUrl } = useWalletClient();
  const { data: tokens } = useSuspenseQuery(
    tokensQueryOptions(network, rpcUrl, accountAddress(account)),
  );
  // The address of the token account whose send form is open.
  const [sendingFrom, setSendingFrom] = useState<string | null>(null);

  if (tokens.length === 0) return <p>No SPL tokens yet.</p>;

  return (
    <ul className="WalletPage__tokens">
      {tokens.map(({ pubkey, account: tokenAccount }) => {
        const { mint, tokenAmount } = tokenAccount.data.parsed.info;
        const isOpen = sendingFrom === pubkey;
        const holding = {
          source: pubkey,
          mint,
          decimals: tokenAmount.decimals,
          amount: BigInt(tokenAmount.amount),
        };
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
            {(isOpen || hasTokensToSend(holding)) && (
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setSendingFrom(isOpen ? null : pubkey)}
              >
                {isOpen ? 'Cancel' : 'Send'}
              </button>
            )}
            {isOpen && <SendToken account={account} holding={holding} />}
          </li>
        );
      })}
    </ul>
  );
}
