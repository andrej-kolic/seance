import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { Address } from '@solana/kit';
import { parseSolTransfer, transferQueries } from '@repo/core';
import { TYPING_PAUSE_MS } from '../transfer';
import { useWalletClient } from '../../../lib/wallet/hooks/use-wallet-client';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';

/**
 * Loads the network fee for the transfer that the `recipient` and
 * `amountText` fields describe, sent from the address `from`. It waits until
 * the fields haven't changed for `TYPING_PAUSE_MS`, and sends no request
 * while they don't describe a valid transfer. While a new fee loads, the
 * previous fee stays on screen.
 */
export function useSolTransferFee(
  from: Address,
  recipient: string,
  amountText: string,
) {
  const { network, rpcUrl } = useWalletClient();
  const transfer = parseSolTransfer(
    useDebouncedValue(recipient, TYPING_PAUSE_MS),
    useDebouncedValue(amountText, TYPING_PAUSE_MS),
  );
  // keepPreviousData: the previous fee stays on screen while a new one loads.
  // Display only, so it stays out of core's query.
  return useQuery({
    ...transferQueries.solTransferFee(network, rpcUrl, from, transfer),
    placeholderData: keepPreviousData,
  });
}
