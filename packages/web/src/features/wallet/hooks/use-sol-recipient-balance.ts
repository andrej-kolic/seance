import { useQuery } from '@tanstack/react-query';
import { isAddress, type Lamports } from '@solana/kit';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import { typedAddressBalanceQueryOptions } from '../queries';
import { TYPING_PAUSE_MS } from '../transfer';
import { useWalletClient } from '../components/WalletClientProvider';

/**
 * Loads the balance of the address in the recipient field, on the wallet
 * client's network. Returns `balance`, which is undefined until it loads, and
 * `failed`, which is true when the request failed. It waits until the field
 * hasn't changed for `TYPING_PAUSE_MS`, and sends no request while the field
 * doesn't hold a valid address.
 */
export function useSolRecipientBalance(recipient: string): {
  balance?: Lamports;
  failed: boolean;
} {
  const { network, rpcUrl } = useWalletClient();
  const current = recipient.trim();
  const settled = useDebouncedValue(current, TYPING_PAUSE_MS);
  const { data, isError } = useQuery(
    typedAddressBalanceQueryOptions(
      network,
      rpcUrl,
      isAddress(settled) ? settled : null,
    ),
  );
  // During the pause, the loaded balance is still the previous address's.
  return settled === current
    ? { balance: data, failed: isError }
    : { failed: false };
}
