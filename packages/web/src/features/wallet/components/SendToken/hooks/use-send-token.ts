import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createsTokenAccount,
  newTokenAccountRent,
  parseTokenTransfer,
  rootErrorMessage,
  tokenTransferInstructionPlan,
  tokenTransferUnchecked,
  type TokenHolding,
  type TokenTransfer,
} from '@repo/core';
import {
  accountAddress,
  canSignTransactions,
  type UiWalletAccount,
} from '../../../client';
import {
  balanceQueryOptions,
  recentTransactionsQueryOptions,
  rentExemptMinimumQueryOptions,
  tokenAccountRentQueryOptions,
  tokensQueryOptions,
} from '../../../queries';
import { tokenTransferProblem } from '../../../transfer';
import { useWalletClient } from '../../WalletClientProvider';
import { useTokenRecipient } from './use-token-recipient';
import { useTokenTransferFee } from './use-token-transfer-fee';

/**
 * The state and actions for sending `holding`'s token to the recipient and
 * amount that `recipient` and `amountText` describe:
 * - `transfer`: that transfer, or null if either is invalid.
 * - `fee`: the query for its network fee.
 * - `newAccountRent`: what creating the recipient's token account costs (see
 *   `newTokenAccountRent`).
 * - `problem`: why the network would refuse the transfer or the tokens would
 *   be lost, or null (see `tokenTransferProblem`).
 * - `isUnchecked`: true while the send must wait for the recipient check, or
 *   for the rent of the token account the send creates, which is loading or
 *   failed (see `tokenTransferUnchecked`).
 * - `recipientFailed`: true when the recipient check failed to load.
 * - `rentFailed`: true when the rent of the token account the send creates
 *   failed to load (see `createsTokenAccount`).
 * - `isRecipientUnused`: true when the recipient holds no SOL and has no
 *   transactions, as a mistyped address does (see `TokenRecipient`).
 * - `canSend`: whether the connected wallet can sign the send.
 * - `sendAction`: sends it from `account` once the wallet approves, then
 *   calls `onSent`.
 * - `signature`, `error`: the confirmed send's signature, or why it failed.
 * - `clearResult`: hides `signature` and `error`, unless a send is running.
 * After every send, successful or not, the balance, tokens, recent
 * transactions and recipient answers reload.
 */
export function useSendToken(
  account: UiWalletAccount,
  holding: TokenHolding,
  recipient: string,
  amountText: string,
  onSent: () => void,
) {
  const walletClient = useWalletClient();
  const queryClient = useQueryClient();
  const { network, rpcUrl } = walletClient;
  const owner = accountAddress(account);
  const fee = useTokenTransferFee(owner, holding, recipient, amountText);
  const { recipient: recipientFacts, failed: recipientFailed } =
    useTokenRecipient(recipient, holding.mint);
  const { data: balance } = useQuery(
    balanceQueryOptions(network, rpcUrl, owner),
  );
  const { data: rentExemptMinimum } = useQuery(
    rentExemptMinimumQueryOptions(network, rpcUrl),
  );
  const { data: tokenAccountRent, isError: rentQueryFailed } = useQuery(
    tokenAccountRentQueryOptions(network, rpcUrl),
  );

  const mutation = useMutation({
    mutationFn: async (transfer: TokenTransfer) => {
      const result = await walletClient.sendTransaction(
        await tokenTransferInstructionPlan(
          walletClient.payer,
          holding,
          transfer,
        ),
      );
      return result.context.signature;
    },
    // Also after a failure: a send that timed out may still have landed.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries(
          balanceQueryOptions(network, rpcUrl, owner),
        ),
        queryClient.invalidateQueries(
          tokensQueryOptions(network, rpcUrl, owner),
        ),
        queryClient.invalidateQueries(
          recentTransactionsQueryOptions(network, rpcUrl, owner),
        ),
        queryClient.invalidateQueries({
          queryKey: ['token-recipient', network],
        }),
      ]),
  });

  const transfer = parseTokenTransfer(recipient, amountText, holding.decimals);
  const facts = {
    balance,
    fee: fee.data,
    rentExemptMinimum,
    recipient: recipientFacts,
    tokenAccountRent,
  };
  return {
    transfer,
    fee,
    newAccountRent: newTokenAccountRent(facts),
    problem: transfer && tokenTransferProblem(holding, transfer, facts),
    isUnchecked: transfer !== null && tokenTransferUnchecked(facts),
    recipientFailed: transfer !== null && recipientFailed,
    rentFailed:
      transfer !== null &&
      rentQueryFailed &&
      createsTokenAccount(recipientFacts) === true,
    isRecipientUnused: transfer !== null && recipientFacts?.isUnused === true,
    canSend: canSignTransactions(account),
    sendAction: () => {
      if (transfer) mutation.mutate(transfer, { onSuccess: onSent });
    },
    clearResult: () => {
      if (!mutation.isPending) mutation.reset();
    },
    isSending: mutation.isPending,
    signature: mutation.data,
    error: mutation.error ? rootErrorMessage(mutation.error) : undefined,
  };
}
