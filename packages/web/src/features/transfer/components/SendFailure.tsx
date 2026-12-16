import type { Signature } from '@solana/kit';
import { explorerTransactionUrl } from '@repo/core';
import { Alert, AlertDescription } from '@repo/ui';
import { shortenBase58 } from '../../../utils/base58';
import { useWalletClient } from '../../../lib/wallet/hooks/use-wallet-client';

interface SendFailureProps {
  // Why the send failed, such as `User rejected the request.`.
  error: string;
  // The send's signature when it may still have landed
  // (`unconfirmedSignature`).
  unconfirmed: Signature | undefined;
}

/**
 * The alert a send form shows when its send fails. When the transfer may
 * still have landed, because only the WebSocket that confirms it failed, the
 * alert says so, with the reason, and links to it on Solana Explorer, so the
 * user checks there before sending it again.
 */
export function SendFailure({ error, unconfirmed }: SendFailureProps) {
  const { network } = useWalletClient().connection;
  if (unconfirmed === undefined) {
    return (
      <Alert variant="destructive">
        <AlertDescription>Could not send: {error}</AlertDescription>
      </Alert>
    );
  }
  return (
    <Alert variant="destructive">
      <AlertDescription>
        Could not confirm the transfer ({error}). It may still land: check{' '}
        <a
          className="font-mono"
          href={explorerTransactionUrl(network, unconfirmed)}
          title={unconfirmed}
          target="_blank"
          rel="noopener noreferrer"
        >
          {shortenBase58(unconfirmed)}
        </a>{' '}
        before sending again.
      </AlertDescription>
    </Alert>
  );
}
