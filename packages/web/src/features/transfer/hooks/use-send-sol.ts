import { useMutation, useQuery } from '@tanstack/react-query';
import {
  accountAddress,
  canSignTransactions,
  type UiWalletAccount,
} from '../../../lib/wallet/client';
import {
  parseSolTransfer,
  rootErrorMessage,
  unconfirmedSignature,
  transferMutations,
  accountQueries,
  transferQueries,
} from '@repo/core';
import { solTransferRefusalMessage } from '../transfer';
import { useWalletClient } from '../../../lib/wallet/hooks/use-wallet-client';
import { useSolRecipient } from './use-sol-recipient';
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
  const { connection } = walletClient;
  const owner = accountAddress(account);
  const fee = useSolTransferFee(owner, recipient, amountText);
  const { data: balance } = useQuery(accountQueries.balance(connection, owner));
  const { recipient: recipientFacts, failed: recipientFailed } =
    useSolRecipient(recipient);
  const { data: rentExemptMinimum } = useQuery(
    transferQueries.rentExemptMinimum(connection),
  );

  const mutation = useMutation(transferMutations.sendSol(walletClient, owner));

  const transfer = parseSolTransfer(recipient, amountText);
  const facts = {
    balance,
    fee: fee.data,
    rentExemptMinimum,
    recipient: recipientFacts,
  };
  return {
    /** The transfer, or null if the recipient or the amount is invalid. */
    transfer,
    /** The query for the transfer's network fee. */
    fee,
    /**
     * Why the network would refuse the transfer or the SOL would be lost,
     * such as "Not enough SOL for this amount and the network fee.", or null
     * if it would go through (see `solTransferRefusalMessage`).
     */
    refusalMessage:
      transfer && solTransferRefusalMessage(owner, transfer, facts),
    /**
     * True while the send must wait for the recipient check, which is loading
     * or failed. The network accepts a send that loses the SOL, so nothing
     * else would stop it.
     */
    isUnchecked: transfer !== null && recipientFacts === undefined,
    /** True while the recipient check loads, not after it fails. */
    isCheckingRecipient:
      transfer !== null && recipientFacts === undefined && !recipientFailed,
    /** True when the recipient check failed to load. */
    recipientFailed: transfer !== null && recipientFailed,
    /**
     * True when the recipient holds no SOL and has no transactions, as a
     * mistyped address does (see `SolRecipient`).
     */
    isRecipientUnused: transfer !== null && recipientFacts?.isUnused === true,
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
