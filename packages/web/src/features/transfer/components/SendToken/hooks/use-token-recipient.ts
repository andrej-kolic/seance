import { useQuery } from '@tanstack/react-query';
import { isAddress, type Address } from '@solana/kit';
import { walletQueries, type TokenRecipient } from '@repo/core';
import { useDebouncedValue } from '../../../../../hooks/use-debounced-value';
import { TYPING_PAUSE_MS } from '../../../transfer';
import { useWalletClient } from '../../../../../lib/wallet/hooks/use-wallet-client';

/**
 * Loads what the network says about the address in the recipient field as the
 * receiver of the token `mint`, on the wallet client's network. Returns
 * `recipient`, which is undefined until it loads, and `failed`, which is true
 * when the request failed. Like `useSolRecipientBalance`, it waits until the
 * field hasn't changed for `TYPING_PAUSE_MS`, and sends no request while the
 * field doesn't hold a valid address.
 */
export function useTokenRecipient(
  recipientText: string,
  mint: Address,
): { recipient?: TokenRecipient; failed: boolean } {
  const { network, rpcUrl } = useWalletClient();
  const current = recipientText.trim();
  const settled = useDebouncedValue(current, TYPING_PAUSE_MS);
  const { data, isError } = useQuery(
    walletQueries.tokenRecipient(
      network,
      rpcUrl,
      isAddress(settled) ? settled : null,
      mint,
    ),
  );
  // During the pause, the loaded answer is still the previous address's.
  return settled === current
    ? { recipient: data, failed: isError }
    : { failed: false };
}
