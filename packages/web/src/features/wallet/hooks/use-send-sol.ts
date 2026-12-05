import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getTransferSolInstruction } from '@solana-program/system';
import type { UiWalletAccount } from '../client';
import {
  balanceQueryOptions,
  recentTransactionsQueryOptions,
  rentExemptMinimumQueryOptions,
} from '../queries';
import {
  parseTransfer,
  recipientCheckPending,
  rootErrorMessage,
  type Transfer,
} from '@repo/core';
import { transferProblem } from '../transfer';
import { useWalletClient } from '../WalletClientProvider';
import { useRecipientBalance } from './use-recipient-balance';
import { useTransferFee } from './use-transfer-fee';

// The plugin signs with either feature, and looks it up on the account.
const SIGNING_FEATURES = [
  'solana:signTransaction',
  'solana:signAndSendTransaction',
];

/**
 * The send form's state and actions, for the transfer the `recipient` and
 * `amountText` fields describe:
 * - `transfer`: that transfer, or null if either field is invalid.
 * - `fee`: the query for its network fee.
 * - `problem`: why the network would refuse the transfer, or null if it
 *   wouldn't (see `transferProblem`).
 * - `isCheckingRecipient`: true while `problem` can't be known yet, because
 *   the recipient's balance it needs is still loading. It turns false if that
 *   balance fails to load.
 * - `sendAction`: sends it from `account` once the wallet approves, then
 *   calls `onSent`.
 * - `signature`, `error`: the confirmed send's signature, or why it failed.
 * - `clearResult`: hides `signature` and `error`, unless a send is running.
 * After every send, successful or not, the balance and recent transactions
 * reload. Why a mutation:
 * docs/template/decisions/T0026-server-state-with-tanstack-query.md
 */
export function useSendSol(
  account: UiWalletAccount,
  recipient: string,
  amountText: string,
  onSent: () => void,
) {
  const walletClient = useWalletClient();
  const queryClient = useQueryClient();
  const { network, rpcUrl } = walletClient;
  const fee = useTransferFee(account.address, recipient, amountText);
  const { data: balance } = useQuery(
    balanceQueryOptions(network, rpcUrl, account.address),
  );
  const { balance: recipientBalance, failed: recipientBalanceFailed } =
    useRecipientBalance(recipient);
  const { data: rentExemptMinimum } = useQuery(
    rentExemptMinimumQueryOptions(network, rpcUrl),
  );

  const mutation = useMutation({
    mutationFn: async ({ destination, amount }: Transfer) => {
      const result = await walletClient.sendTransaction([
        getTransferSolInstruction({
          source: walletClient.payer,
          destination,
          amount,
        }),
      ]);
      return result.context.signature;
    },
    // Also after a failure: a send that timed out may still have landed.
    onSettled: (_signature, _error, { destination }) =>
      Promise.all([
        queryClient.invalidateQueries(
          balanceQueryOptions(network, rpcUrl, account.address),
        ),
        queryClient.invalidateQueries(
          balanceQueryOptions(network, rpcUrl, destination),
        ),
        queryClient.invalidateQueries(
          recentTransactionsQueryOptions(network, rpcUrl, account.address),
        ),
      ]),
  });

  const transfer = parseTransfer(recipient, amountText);
  const facts = { balance, fee: fee.data, rentExemptMinimum, recipientBalance };
  const problem = transfer && transferProblem(account.address, transfer, facts);
  return {
    transfer,
    fee,
    problem,
    // A failed lookup stops the wait: the wallet plugin checks the transfer
    // against the network before the wallet asks, and shows its refusal.
    isCheckingRecipient:
      transfer !== null &&
      !recipientBalanceFailed &&
      recipientCheckPending(account.address, transfer, facts),
    canSend: account.features.some((feature) =>
      SIGNING_FEATURES.includes(feature),
    ),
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
