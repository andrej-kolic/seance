import { useActionState } from 'react';
import { isAbortError } from '@solana/kit';
import {
  useConnect,
  type UiWallet,
  type UiWalletAccount,
} from '@wallet-standard/react';

/**
 * A form action that asks `wallet` to connect and passes its first account to
 * `onConnected`. A refusal or failure becomes `error`, a message to show; an
 * aborted connect, which a later one replaced, shows nothing.
 */
export function useConnectWallet(
  wallet: UiWallet,
  onConnected: (account: UiWalletAccount) => void,
) {
  const [, connect] = useConnect(wallet);
  const [error, connectAction, isConnecting] = useActionState(async () => {
    try {
      const [first] = await connect();
      if (!first) return 'The wallet shared no account.';
      onConnected(first);
      return null;
    } catch (cause) {
      if (isAbortError(cause)) return null;
      return cause instanceof Error ? cause.message : String(cause);
    }
  }, null);
  return { error, connectAction, isConnecting };
}
