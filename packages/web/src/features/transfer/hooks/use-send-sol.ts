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
  transferMutations,
  accountQueries,
  transferQueries,
} from '@repo/core';
import { solTransferRefusalMessage } from '../transfer';
import { useWalletClient } from '../../../lib/wallet/hooks/use-wallet-client';
import { useSolRecipientBalance } from './use-sol-recipient-balance';
import { useSolTransferFee } from './use-sol-transfer-fee';

/**
 * The state and actions for sending the transfer that `recipient` and
 * `amountText` describe. After every send, successful or not, the balance and
 * recent transactions reload (`transferMutations.sendSol`).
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
    accountQueries.balance(network, rpcUrl, owner),
  );
  const { balance: recipientBalance, failed: recipientBalanceFailed } =
    useSolRecipientBalance(recipient);
  const { data: rentExemptMinimum } = useQuery(
    transferQueries.rentExemptMinimum(network, rpcUrl),
  );

  const mutation = useMutation(transferMutations.sendSol(walletClient, owner));

  const transfer = parseSolTransfer(recipient, amountText);
  const facts = { balance, fee: fee.data, rentExemptMinimum, recipientBalance };
  return {
    /** The transfer, or null if the recipient or the amount is invalid. */
    transfer,
    /** The query for the transfer's network fee. */
    fee,
    /**
     * Why the network would refuse the transfer, such as "Not enough SOL for
     * this amount and the network fee.", or null if it wouldn't (see
     * `solTransferRefusalMessage`).
     */
    refusalMessage:
      transfer && solTransferRefusalMessage(owner, transfer, facts),
    /**
     * True while `refusalMessage` can't be known yet, because the recipient's
     * balance it needs is still loading. It turns false if that balance fails
     * to load.
     */
    isCheckingRecipient:
      transfer !== null &&
      // A failed lookup stops the wait: the wallet plugin checks the transfer
      // against the network before the wallet asks, and shows its refusal.
      !recipientBalanceFailed &&
      solRecipientUnchecked(owner, transfer, facts),
    /** Whether the connected wallet can sign the send. */
    canSend: canSignTransactions(account),
    /**
     * Sends the transfer from `account` once the wallet approves, then calls
     * `onSent`.
     */
    sendAction: () => {
      if (transfer) mutation.mutate(transfer, { onSuccess: onSent });
    },
    /** Hides `signature` and `error`, unless a send is running. */
    clearResult: () => {
      if (!mutation.isPending) mutation.reset();
    },
    /** True from the start of a send until it is confirmed or fails. */
    isSending: mutation.isPending,
    /** The confirmed send's signature. */
    signature: mutation.data,
    /** Why the last send failed. */
    error: mutation.error ? rootErrorMessage(mutation.error) : undefined,
    /**
     * The failed send's signature when it may still have landed (see
     * `unconfirmedSignature`).
     */
    unconfirmed: mutation.error
      ? unconfirmedSignature(mutation.error)
      : undefined,
  };
}
