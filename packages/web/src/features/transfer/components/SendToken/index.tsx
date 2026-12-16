import { useId, useState } from 'react';
import { Button, Checkbox, Input } from '@repo/ui';
import { explorerTransactionUrl, type TokenHolding } from '@repo/core';
import type { UiWalletAccount } from '../../../../lib/wallet/client';
import { formatSol } from '../../../../utils/amount';
import { shortenBase58 } from '../../../../utils/base58';
import { TransferFee } from '../TransferFee';
import { SendFailure } from '../SendFailure';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';
import { useSendToken } from './hooks/use-send-token';
import { sendFormClass } from '../../send-form-class';

interface SendTokenProps {
  account: UiWalletAccount;
  holding: TokenHolding;
}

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
export function SendToken({ account, holding }: SendTokenProps) {
  const recipientId = useId();
  const amountId = useId();
  const [recipient, setRecipient] = useState('');
  const [recipientChecked, setRecipientChecked] = useState(false);
  const [amountText, setAmountText] = useState('');
  const { network } = useWalletClient().connection;
  const {
    transfer,
    fee,
    newAccountRent,
    refusalMessage,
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
    <form action={sendAction} className={sendFormClass}>
      <label htmlFor={recipientId}>Recipient address</label>
      <Input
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
      <Input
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

      {refusalMessage && (
        <p role="alert" className="text-destructive">
          {refusalMessage}
        </p>
      )}
      {recipientFailed && (
        <p role="alert" className="text-destructive">
          Could not check the recipient&apos;s address.
        </p>
      )}
      {rentFailed && (
        <p role="alert" className="text-destructive">
          Could not load what the recipient&apos;s new token account costs.
        </p>
      )}
      {isRecipientUnused && (
        <>
          <p role="alert" className="text-destructive">
            This address has no SOL and no transactions. If it is mistyped, no
            one can ever use the tokens you send to it.
          </p>
          <label className="col-span-full flex items-center gap-2">
            <Checkbox
              checked={recipientChecked}
              onCheckedChange={setRecipientChecked}
              disabled={isSending}
            />
            I checked the address
          </label>
        </>
      )}

      <Button
        type="submit"
        disabled={
          !canSend ||
          !transfer ||
          refusalMessage !== null ||
          isUnchecked ||
          (isRecipientUnused && !recipientChecked) ||
          isSending
        }
      >
        {canSend ? 'Send' : 'Wallet cannot send transactions'}
      </Button>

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
              className="font-mono"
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
