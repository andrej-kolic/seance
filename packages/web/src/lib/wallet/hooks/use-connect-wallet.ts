import { useState } from 'react';
import {
  isAbortError,
  isSolanaError,
  SOLANA_ERROR__WALLET__NOT_CONNECTED,
} from '@solana/kit';
import type { UiWallet } from '../client';
import { useWalletClient } from './use-wallet-client';

/** The last wallet asked to connect. */
export interface ConnectAttempt {
  wallet: UiWallet;
  /** Why it did not connect, or `null` while it has not answered. */
  error: string | null;
}

/**
 * Asks a wallet to connect and tracks the answer for a whole menu of wallets.
 * `attempt` is the wallet asked last, until it connects. A refusal or failure
 * becomes its `error`, a message to show, until `dismissError`. A new connect
 * replaces the one before, which then shows nothing. A wallet that was
 * connected before stays connected unless the new one connects. `onConnected`
 * runs once it has.
 */
export function useConnectWallet(onConnected?: () => void) {
  const walletClient = useWalletClient();
  // Not useActionState: it queues calls, so a wallet that never answers would
  // block connecting another one.
  const [attempt, setAttempt] = useState<ConnectAttempt | null>(null);

  const connect = async (wallet: UiWallet) => {
    const started: ConnectAttempt = { wallet, error: null };
    const settle = (next: ConnectAttempt | null) =>
      setAttempt((current) => (current === started ? next : current));

    setAttempt(started);
    try {
      await walletClient.wallet.connect(wallet);
      settle(null);
      onConnected?.();
    } catch (cause) {
      settle(
        isAbortError(cause) ? null : { wallet, error: connectErrorText(cause) },
      );
    }
  };

  const dismissError = () =>
    setAttempt((current) => (current?.error == null ? current : null));

  return { attempt, connect, dismissError };
}

function connectErrorText(cause: unknown): string {
  // Its production message is only an error code.
  if (isSolanaError(cause, SOLANA_ERROR__WALLET__NOT_CONNECTED)) {
    return 'The wallet shared no account.';
  }
  return cause instanceof Error ? cause.message : String(cause);
}
