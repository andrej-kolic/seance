import { useMutation, useQuery } from '@tanstack/react-query';
import {
  createsTokenAccount,
  newTokenAccountRent,
  parseTokenTransfer,
  rootErrorMessage,
  unconfirmedSignature,
  tokenTransferUnchecked,
  transferMutations,
  type TokenHolding,
  accountQueries,
  transferQueries,
} from '@repo/core';
import {
  accountAddress,
  canSignTransactions,
  type UiWalletAccount,
} from '../../../../../lib/wallet/client';
import { tokenTransferRefusalMessage } from '../../../transfer';
import { useWalletClient } from '../../../../../lib/wallet/hooks/use-wallet-client';
import { useTokenRecipient } from './use-token-recipient';
import { useTokenTransferFee } from './use-token-transfer-fee';

/**
 * The state and actions for sending `holding`'s token to the recipient and
 * amount that `recipient` and `amountText` describe. After every send,
 * successful or not, the balance, tokens, recent transactions and recipient
 * answers reload (`transferMutations.sendToken`).
 */
export function useSendToken(
  account: UiWalletAccount,
  holding: TokenHolding,
  recipient: string,
  amountText: string,
  onSent: () => void,
) {
  const walletClient = useWalletClient();
  const { connection } = walletClient;
  const owner = accountAddress(account);
  const fee = useTokenTransferFee(owner, holding, recipient, amountText);
  const { recipient: recipientFacts, failed: recipientFailed } =
    useTokenRecipient(recipient, holding.mint);
  const { data: balance } = useQuery(accountQueries.balance(connection, owner));
  const { data: rentExemptMinimum } = useQuery(
    transferQueries.rentExemptMinimum(connection),
  );
  const { data: tokenAccountRent, isError: rentQueryFailed } = useQuery(
    transferQueries.tokenAccountRent(connection),
  );

  const mutation = useMutation(
    transferMutations.sendToken(walletClient, owner, holding),
  );

  const transfer = parseTokenTransfer(recipient, amountText, holding.decimals);
  const facts = {
    balance,
    fee: fee.data,
    rentExemptMinimum,
    recipient: recipientFacts,
    tokenAccountRent,
  };
  return {
    /** The transfer, or null if the recipient or the amount is invalid. */
    transfer,
    /** The query for the transfer's network fee. */
    fee,
    /**
     * What creating the recipient's token account costs (see
     * `newTokenAccountRent`).
     */
    newAccountRent: newTokenAccountRent(facts),
    /**
     * Why the network would refuse the transfer or the tokens would be lost,
     * such as "The account holds less of this token than the amount.", or
     * null if it would go through (see `tokenTransferRefusalMessage`).
     */
    refusalMessage:
      transfer && tokenTransferRefusalMessage(holding, transfer, facts),
    /**
     * True while the send must wait for the recipient check, or for the rent
     * of the token account the send creates, which is loading or failed (see
     * `tokenTransferUnchecked`).
     */
    isUnchecked: transfer !== null && tokenTransferUnchecked(facts),
    /** True while the recipient check loads, not after it fails. */
    isCheckingRecipient:
      transfer !== null && recipientFacts === undefined && !recipientFailed,
    /** True when the recipient check failed to load. */
    recipientFailed: transfer !== null && recipientFailed,
    /**
     * True when the rent of the token account the send creates failed to load
     * (see `createsTokenAccount`).
     */
    rentFailed:
      transfer !== null &&
      rentQueryFailed &&
      createsTokenAccount(recipientFacts) === true,
    /**
     * True when the recipient holds no SOL and has no transactions, as a
     * mistyped address does (see `TokenRecipient`).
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
