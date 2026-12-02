import { startTransition, useActionState } from 'react';
import { walletClient } from '../client';

/**
 * A form action that disconnects the connected wallet. A failure becomes
 * `error`, a message to show until it fails again or `clearError` runs; the
 * app forgets the account either way.
 */
export function useDisconnectWallet() {
  const [error, dispatch, isDisconnecting] = useActionState(
    async (_previous: string | null, intent: 'disconnect' | 'clear') => {
      if (intent === 'clear') return null;
      try {
        await walletClient.wallet.disconnect();
        return null;
      } catch (cause) {
        return cause instanceof Error ? cause.message : String(cause);
      }
    },
    null,
  );
  return {
    error,
    disconnectAction: () => dispatch('disconnect'),
    clearError: () => startTransition(() => dispatch('clear')),
    isDisconnecting,
  };
}
