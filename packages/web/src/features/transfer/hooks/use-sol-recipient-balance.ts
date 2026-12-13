import { useQuery } from '@tanstack/react-query';
import { isAddress } from '@solana/kit';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import { TYPING_PAUSE_MS } from '../transfer';
import { accountQueries } from '@repo/core';
import { useWalletClient } from '../../../lib/wallet/hooks/use-wallet-client';

/**
 * Loads the balance of the address in the recipient field, on the wallet
 * client's network. It waits until the field hasn't changed for
 * `TYPING_PAUSE_MS`, and sends no request while the field doesn't hold a valid
 * address.
 */
export function useSolRecipientBalance(recipient: string) {
  const { network, rpcUrl } = useWalletClient();
  const current = recipient.trim();
  const settled = useDebouncedValue(current, TYPING_PAUSE_MS);
  const { data, isError } = useQuery(
    accountQueries.typedAddressBalance(
      network,
      rpcUrl,
      isAddress(settled) ? settled : null,
    ),
  );
  // During the pause, the loaded balance is still the previous address's.
  const isSettled = settled === current;
  return {
    /**
     * The recipient's balance, or undefined while it loads and while the field
     * is still changing.
     */
    balance: isSettled ? data : undefined,
    /**
     * True when the request for the balance failed. False while the field is
     * still changing, even after a failed request.
     */
    failed: isSettled && isError,
  };
}
