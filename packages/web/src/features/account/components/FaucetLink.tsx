import React from 'react';
import type { Address } from '@solana/kit';
import { faucetUrl } from '@repo/core';
import { useWalletClient } from '../../../lib/wallet/hooks/use-wallet-client';

interface FaucetLinkProps {
  address: Address;
}

// A "Faucet" row for the account's list: a link to the web faucet with the
// address filled in, such as "Get devnet SOL", because the public RPC servers
// refuse airdrops. Mainnet has no faucet, so there it renders nothing.
export function FaucetLink({
  address,
}: FaucetLinkProps): React.JSX.Element | null {
  const { network } = useWalletClient();

  const url = faucetUrl(network, address);
  if (!url) return null;

  return (
    <>
      <dt>Faucet</dt>
      <dd>
        <a href={url} target="_blank" rel="noopener noreferrer">
          Get {network} SOL
        </a>
      </dd>
    </>
  );
}
