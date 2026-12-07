import { useQuery } from '@tanstack/react-query';
import type { Address } from '@solana/kit';
import { parseTokenTransfer, type TokenHolding } from '@repo/core';
import { useDebouncedValue } from '../../../../../hooks/use-debounced-value';
import { tokenTransferFeeQueryOptions } from '../../../queries';
import { TYPING_PAUSE_MS } from '../../../transfer';
import { useWalletClient } from '../../WalletClientProvider';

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
  return useQuery(
    tokenTransferFeeQueryOptions(network, rpcUrl, from, holding, transfer),
  );
}
