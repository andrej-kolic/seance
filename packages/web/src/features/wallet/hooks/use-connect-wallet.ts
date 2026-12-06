import { useActionState } from 'react';
import {
  isAbortError,
  isSolanaError,
  SOLANA_ERROR__WALLET__NOT_CONNECTED,
} from '@solana/kit';
import type { UiWallet } from '../client';
import { useWalletClient } from '../components/WalletClientProvider';

/**
 * A form action that asks `wallet` to connect. A refusal or failure becomes
 * `error`, a message to show; an aborted connect, which a later one replaced,
 * shows nothing.
 */
export function useConnectWallet(wallet: UiWallet) {
  const walletClient = useWalletClient();
  const [error, connectAction, isConnecting] = useActionState(async () => {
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
