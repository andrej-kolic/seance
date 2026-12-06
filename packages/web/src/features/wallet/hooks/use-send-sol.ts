import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getTransferSolInstruction } from '@solana-program/system';
import type { UiWalletAccount } from '../client';
import {
  balanceQueryOptions,
  recentTransactionsQueryOptions,
  rentExemptMinimumQueryOptions,
} from '../queries';
import {
  parseSolTransfer,
  solRecipientUnchecked,
  rootErrorMessage,
  type SolTransfer,
} from '@repo/core';
import { solTransferProblem } from '../transfer';
import { useWalletClient } from '../components/WalletClientProvider';
import { useSolRecipientBalance } from './use-sol-recipient-balance';
import { useSolTransferFee } from './use-sol-transfer-fee';

// The plugin signs with either feature, and looks it up on the account.
const SIGNING_FEATURES = [
  'solana:signTransaction',
  'solana:signAndSendTransaction',
];

/**
 * The state and actions for sending the transfer that `recipient` and
 * `amountText` describe:
 * - `transfer`: that transfer, or null if either is invalid.
 * - `fee`: the query for its network fee.
 * - `problem`: why the network would refuse the transfer, or null if it
 *   wouldn't (see `solTransferProblem`).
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
  const fee = useSolTransferFee(account.address, recipient, amountText);
  const { data: balance } = useQuery(
    balanceQueryOptions(network, rpcUrl, account.address),
  );
  const { balance: recipientBalance, failed: recipientBalanceFailed } =
    useSolRecipientBalance(recipient);
  const { data: rentExemptMinimum } = useQuery(
    rentExemptMinimumQueryOptions(network, rpcUrl),
  );

  const mutation = useMutation({
    mutationFn: async ({ destination, amount }: SolTransfer) => {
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

  const transfer = parseSolTransfer(recipient, amountText);
  const facts = { balance, fee: fee.data, rentExemptMinimum, recipientBalance };
  const problem =
    transfer && solTransferProblem(account.address, transfer, facts);
  return {
    transfer,
    fee,
    problem,
    // A failed lookup stops the wait: the wallet plugin checks the transfer
    // against the network before the wallet asks, and shows its refusal.
    isCheckingRecipient:
      transfer !== null &&
      !recipientBalanceFailed &&
      solRecipientUnchecked(account.address, transfer, facts),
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
