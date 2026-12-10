import { useMutation, useQuery } from '@tanstack/react-query';
import {
  accountAddress,
  canSignTransactions,
  type UiWalletAccount,
} from '../../../lib/wallet/client';
import {
  parseSolTransfer,
  solRecipientUnchecked,
  rootErrorMessage,
  unconfirmedSignature,
  walletMutations,
  walletQueries,
} from '@repo/core';
import { solTransferProblem } from '../transfer';
import { useWalletClient } from '../../../lib/wallet/hooks/use-wallet-client';
import { useSolRecipientBalance } from './use-sol-recipient-balance';
import { useSolTransferFee } from './use-sol-transfer-fee';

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
 * - `unconfirmed`: the failed send's signature when it may still have landed
 *   (see `unconfirmedSignature`).
 * - `clearResult`: hides `signature` and `error`, unless a send is running.
 * After every send, successful or not, the balance and recent transactions
 * reload (`walletMutations.sendSol`).
 */
export function useSendSol(
  account: UiWalletAccount,
  recipient: string,
  amountText: string,
  onSent: () => void,
) {
  const walletClient = useWalletClient();
  const { network, rpcUrl } = walletClient;
  const owner = accountAddress(account);
  const fee = useSolTransferFee(owner, recipient, amountText);
  const { data: balance } = useQuery(
    walletQueries.balance(network, rpcUrl, owner),
  );
  const { balance: recipientBalance, failed: recipientBalanceFailed } =
    useSolRecipientBalance(recipient);
  const { data: rentExemptMinimum } = useQuery(
    walletQueries.rentExemptMinimum(network, rpcUrl),
  );

  const mutation = useMutation(walletMutations.sendSol(walletClient, owner));

  const transfer = parseSolTransfer(recipient, amountText);
  const facts = { balance, fee: fee.data, rentExemptMinimum, recipientBalance };
  const problem = transfer && solTransferProblem(owner, transfer, facts);
  return {
    transfer,
    fee,
    problem,
    // A failed lookup stops the wait: the wallet plugin checks the transfer
    // against the network before the wallet asks, and shows its refusal.
    isCheckingRecipient:
      transfer !== null &&
      !recipientBalanceFailed &&
      solRecipientUnchecked(owner, transfer, facts),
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
    unconfirmed: mutation.error
      ? unconfirmedSignature(mutation.error)
      : undefined,
  };
}
