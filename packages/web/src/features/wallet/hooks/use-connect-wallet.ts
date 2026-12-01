import { useActionState } from 'react';
import { isAbortError } from '@solana/kit';
import type { UiWallet } from '@wallet-standard/react';
import { walletClient } from '../client';

/**
 * A form action that asks `wallet` to connect. A refusal or failure becomes
 * `error`, a message to show; an aborted connect, which a later one replaced,
 * shows nothing.
 */
export function useConnectWallet(wallet: UiWallet) {
  const [error, connectAction, isConnecting] = useActionState(async () => {
    try {
      await walletClient.wallet.connect(wallet);
      return null;
    } catch (cause) {
      if (isAbortError(cause)) return null;
      return cause instanceof Error ? cause.message : String(cause);
    }
  }, null);
  return { error, connectAction, isConnecting };
}
