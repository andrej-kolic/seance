import type { Address } from '@solana/kit';
import { faucetUrl } from '@repo/core';
import { cn } from 'cn';
import { buttonVariants } from '@repo/ui/shadcn/button';
import { useWalletClient } from '../../../lib/wallet/hooks/use-wallet-client';

interface FaucetLinkProps {
  address: Address;
}

// A link that looks like a button, such as "Get devnet SOL": it goes to the web
// faucet with the address filled in, because the public RPC servers refuse
// airdrops. Mainnet has no faucet, so there it renders nothing.
export function FaucetLink({ address }: FaucetLinkProps) {
  const { network } = useWalletClient().connection;

  const url = faucetUrl(network, address);
  if (!url) return null;

  return (
    <a
      className={cn(buttonVariants({ variant: 'outline' }), 'no-underline')}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
    >
      Get {network} SOL
    </a>
  );
}
