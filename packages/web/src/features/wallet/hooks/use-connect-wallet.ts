import { useActionState } from 'react';
import {
  isAbortError,
  isSolanaError,
  SOLANA_ERROR__WALLET__NOT_CONNECTED,
} from '@solana/kit';
import { walletClient, type UiWallet } from '../client';

/**
 * A form action that asks `wallet` to connect, calling `onStart` first. A
 * refusal or failure becomes `error`, a message to show; an aborted connect,
 * which a later one replaced, shows nothing.
 */
export function useConnectWallet(wallet: UiWallet, onStart: () => void) {
  const [error, connectAction, isConnecting] = useActionState(async () => {
    onStart();
    try {
      await walletClient.wallet.connect(wallet);
      return null;
    } catch (cause) {
      if (isAbortError(cause)) return null;
      // Its production message is only an error code.
      if (isSolanaError(cause, SOLANA_ERROR__WALLET__NOT_CONNECTED)) {
        return 'The wallet shared no account.';
      }
      return cause instanceof Error ? cause.message : String(cause);
    }
  }, null);
  return { error, connectAction, isConnecting };
}
