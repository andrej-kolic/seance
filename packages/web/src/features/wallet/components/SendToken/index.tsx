import React, { useId, useState } from 'react';
import { explorerTransactionUrl, type TokenHolding } from '@repo/core';
import type { UiWalletAccount } from '../../../../lib/wallet/client';
import { formatSol } from '../../amount';
import { shortenBase58 } from '../../base58';
import { TransferFee } from '../TransferFee';
import { SendFailure } from '../SendFailure';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';
import { useSendToken } from './hooks/use-send-token';

type SendTokenProps = {
  account: UiWalletAccount;
  holding: TokenHolding;
  // The token's name as its row shows it, such as `USD Coin` or `Es9v…wNYB`.
  label: string;
};

/**
 * The form that sends `holding`'s token: recipient and amount fields, the
 * network fee, the cost of the recipient's new token account when it has
 * none, and a Send button. Like `SendSol`, Send is disabled, with the reason
 * shown, when the send would be refused or lose the tokens, and while the
 * recipient check or the cost of the recipient's new token account loads.
 * When the recipient address was never used, Send also waits until the user
 * ticks that they checked it. Once the send is confirmed, the form links to it
 * on Solana Explorer, as its alert does when only the wait for that
 * confirmation fails, and a successful send clears the amount.
 */
export function SendToken({
  account,
  holding,
  label,
}: SendTokenProps): React.JSX.Element {
  const recipientId = useId();
  const amountId = useId();
  const [recipient, setRecipient] = useState('');
  const [recipientChecked, setRecipientChecked] = useState(false);
  const [amountText, setAmountText] = useState('');
  const { network } = useWalletClient();
  const {
    transfer,
    fee,
    newAccountRent,
    problem,
    isUnchecked,
    recipientFailed,
    rentFailed,
    isRecipientUnused,
    canSend,
    sendAction,
    clearResult,
    isSending,
    signature,
    error,
    unconfirmed,
  } = useSendToken(account, holding, recipient, amountText, () =>
    setAmountText(''),
  );

  return (
    <form
      action={sendAction}
      aria-label={`Send ${label}`}
      className="WalletPanel__send"
    >
      <label htmlFor={recipientId}>Recipient address</label>
      <input
        id={recipientId}
        value={recipient}
        onChange={(event) => {
          setRecipient(event.target.value);
          setRecipientChecked(false);
          clearResult();
        }}
        autoComplete="off"
        spellCheck={false}
        disabled={isSending}
      />

      <label htmlFor={amountId}>Amount</label>
      <input
        id={amountId}
        value={amountText}
        onChange={(event) => {
          setAmountText(event.target.value);
          clearResult();
        }}
        inputMode="decimal"
        autoComplete="off"
        disabled={isSending}
      />

      {transfer && <TransferFee fee={fee.data} isError={fee.isError} />}
      {transfer && newAccountRent !== undefined && (
        <p>Recipient&apos;s new token account: {formatSol(newAccountRent)}</p>
      )}

      {problem && <p role="alert">{problem}</p>}
      {recipientFailed && (
        <p role="alert">Could not check the recipient&apos;s address.</p>
      )}
      {rentFailed && (
        <p role="alert">
          Could not load what the recipient&apos;s new token account costs.
        </p>
      )}
      {isRecipientUnused && (
        <>
          <p role="alert">
            This address has no SOL and no transactions. If it is mistyped, no
            one can ever use the tokens you send to it.
          </p>
          <label>
            <input
              type="checkbox"
              checked={recipientChecked}
              onChange={(event) => setRecipientChecked(event.target.checked)}
              disabled={isSending}
            />
            I checked the address
          </label>
        </>
      )}

      <button
        type="submit"
        disabled={
          !canSend ||
          !transfer ||
          problem !== null ||
          isUnchecked ||
          (isRecipientUnused && !recipientChecked) ||
          isSending
        }
      >
        {canSend ? 'Send' : 'Wallet cannot send transactions'}
      </button>

      {error !== undefined && (
        <SendFailure error={error} unconfirmed={unconfirmed} />
      )}

      {/* Kept even when empty: screen readers announce changes only to a
          status element that is already on the page. */}
      <output>
        {isSending && 'Sending…'}

        {signature !== undefined && (
          <>
            Sent{' '}
            <a
              className="WalletPanel__signature"
              href={explorerTransactionUrl(network, signature)}
              title={signature}
              target="_blank"
              rel="noopener noreferrer"
            >
              {shortenBase58(signature)}
            </a>
          </>
        )}
      </output>
    </form>
  );
}
