import { useActionState } from 'react';
import { useDisconnect, type UiWallet } from '@wallet-standard/react';

/**
 * A form action that disconnects `wallet`, then calls `onDisconnected`. A
 * failure becomes `error`, a message to show, and the account stays shown.
 */
export function useDisconnectWallet(
  wallet: UiWallet,
  onDisconnected: () => void,
) {
  const [, disconnect] = useDisconnect(wallet);
  const [error, disconnectAction, isDisconnecting] = useActionState(
    async () => {
      try {
        await disconnect();
        onDisconnected();
        return null;
      } catch (cause) {
        return cause instanceof Error ? cause.message : String(cause);
      }
    },
    null,
  );
  return { error, disconnectAction, isDisconnecting };
}
