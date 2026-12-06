import { useActionState } from 'react';
import { useWalletClient } from '../components/WalletClientProvider';

/**
 * A form action that disconnects the connected wallet. A failure becomes
 * `error`, a new object each time, so a caller can tell one failure from the
 * next; the app forgets the account either way.
 */
export function useDisconnectWallet() {
  const walletClient = useWalletClient();
  const [error, disconnectAction, isDisconnecting] = useActionState(
    async (): Promise<{ message: string } | null> => {
      try {
        await walletClient.wallet.disconnect();
        return null;
      } catch (cause) {
        return {
          message: cause instanceof Error ? cause.message : String(cause),
        };
      }
    },
    null,
  );
  return { error, disconnectAction, isDisconnecting };
}
