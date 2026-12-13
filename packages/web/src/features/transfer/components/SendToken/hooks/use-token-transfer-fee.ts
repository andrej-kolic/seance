import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { Address } from '@solana/kit';
import {
  parseTokenTransfer,
  type TokenHolding,
  transferQueries,
} from '@repo/core';
import { useDebouncedValue } from '../../../../../hooks/use-debounced-value';
import { TYPING_PAUSE_MS } from '../../../transfer';
import { useWalletClient } from '../../../../../lib/wallet/hooks/use-wallet-client';

/**
 * Loads the network fee for sending `holding`'s token from the address
 * `from`, to the recipient and amount the fields hold. Like
 * `useSolTransferFee`, it waits until the fields haven't changed for
 * `TYPING_PAUSE_MS`, and sends no request while they don't describe a valid
 * transfer.
 */
export function useTokenTransferFee(
  from: Address,
  holding: TokenHolding,
  recipient: string,
  amountText: string,
) {
  const { network, rpcUrl } = useWalletClient();
  const transfer = parseTokenTransfer(
    useDebouncedValue(recipient, TYPING_PAUSE_MS),
    useDebouncedValue(amountText, TYPING_PAUSE_MS),
    holding.decimals,
  );
  // keepPreviousData: the previous fee stays on screen while a new one loads.
  // Display only, so it stays out of core's query.
  return useQuery({
    ...transferQueries.tokenTransferFee(
      network,
      rpcUrl,
      from,
      holding,
      transfer,
    ),
    placeholderData: keepPreviousData,
  });
}
