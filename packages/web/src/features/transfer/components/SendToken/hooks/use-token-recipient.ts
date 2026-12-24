import { useQuery } from '@tanstack/react-query';
import { isAddress, type Address } from '@solana/kit';
import { transferQueries } from '@repo/core';
import { useDebouncedValue } from '../../../../../hooks/use-debounced-value';
import { TYPING_PAUSE_MS } from '../../../transfer';
import { useWalletClient } from '../../../../../lib/wallet/hooks/use-wallet-client';

/**
 * Loads what the network says about the address in the recipient field as the
 * receiver of the token `mint`, on the wallet client's network. Like
 * `useSolRecipient`, it waits until the field hasn't changed for
 * `TYPING_PAUSE_MS`, and sends no request while the field doesn't hold a valid
 * address.
 */
export function useTokenRecipient(recipientText: string, mint: Address) {
  const { connection } = useWalletClient();
  const current = recipientText.trim();
  const settled = useDebouncedValue(current, TYPING_PAUSE_MS);
  const { data, isError } = useQuery(
    transferQueries.tokenRecipient(
      connection,
      isAddress(settled) ? settled : null,
      mint,
    ),
  );
  // During the pause, the loaded answer is still the previous address's.
  const isSettled = settled === current;
  return {
    /**
     * What the network says about the recipient, or undefined while it loads
     * and while the field is still changing.
     */
    recipient: isSettled ? data : undefined,
    /**
     * True when the request about the recipient failed and there is no earlier
     * answer. False while the field is still changing.
     */
    failed: isSettled && data === undefined && isError,
  };
}
