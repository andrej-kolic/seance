import { useActionState } from 'react';
import { walletClient } from '../client';

/**
 * A form action that disconnects the connected wallet. A failure becomes
 * `error`, a message to show; the app forgets the account either way.
 */
export function useDisconnectWallet() {
  const [error, disconnectAction, isDisconnecting] = useActionState(
    async () => {
      try {
        await walletClient.wallet.disconnect();
        return null;
      } catch (cause) {
        return cause instanceof Error ? cause.message : String(cause);
      }
    },
    null,
  );
  return { error, disconnectAction, isDisconnecting };
}
