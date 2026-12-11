import React from 'react';
import type { Signature } from '@solana/kit';
import { explorerTransactionUrl } from '@repo/core';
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
export function SendFailure({
  error,
  unconfirmed,
}: SendFailureProps): React.JSX.Element {
  const { network } = useWalletClient();
  if (unconfirmed === undefined) {
    return <p role="alert">Could not send: {error}</p>;
  }
  return (
    <p role="alert">
      Could not confirm the transfer ({error}). It may still land: check{' '}
      <a
        className="SendForm__signature"
        href={explorerTransactionUrl(network, unconfirmed)}
        title={unconfirmed}
        target="_blank"
        rel="noopener noreferrer"
      >
        {shortenBase58(unconfirmed)}
      </a>{' '}
      before sending again.
    </p>
  );
}
