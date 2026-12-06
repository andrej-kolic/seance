import { useQuery } from '@tanstack/react-query';
import { solTransferFeeQueryOptions } from '../queries';
import { parseSolTransfer } from '@repo/core';
import { TYPING_PAUSE_MS } from '../transfer';
import { useWalletClient } from '../components/WalletClientProvider';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';

/**
 * Loads the network fee for the transfer that the `recipient` and
 * `amountText` fields describe, sent from the address `from`. It waits until
 * the fields haven't changed for `TYPING_PAUSE_MS`, and sends no request
 * while they don't describe a valid transfer.
 */
export function useSolTransferFee(
  from: string,
  recipient: string,
  amountText: string,
) {
  const { network, rpcUrl } = useWalletClient();
  const transfer = parseSolTransfer(
    useDebouncedValue(recipient, TYPING_PAUSE_MS),
    useDebouncedValue(amountText, TYPING_PAUSE_MS),
  );
  return useQuery(solTransferFeeQueryOptions(network, rpcUrl, from, transfer));
}
