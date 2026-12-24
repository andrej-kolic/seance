import { useId, useState, type ReactNode } from 'react';
import {
  Alert,
  AlertDescription,
  Button,
  Field,
  FieldGroup,
  FieldLabel,
  Input,
} from '@repo/ui';
import type { UiWalletAccount } from '../../../../lib/wallet/client';
import { explorerTransactionUrl } from '@repo/core';
import { useSendSol } from '../../hooks/use-send-sol';
import { shortenBase58 } from '../../../../utils/base58';
import { TransferFee } from '../TransferFee';
import { SendFailure } from '../SendFailure';
import { UnusedRecipientWarning } from '../UnusedRecipientWarning';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';

interface SendSolProps {
  account: UiWalletAccount;
  /** The picker of what to send, shown beside the amount. */
  asset: ReactNode;
}

/**
 * The send form: `asset` beside the amount field, a recipient field, the
 * network fee and a Send button. Send is disabled, with the reason shown, when
 * the send would be refused or lose the SOL, and while the recipient check
 * loads or after it fails. When the recipient address was never used, Send
 * also waits until the user ticks that they checked it. The wallet asks the
 * user to approve the transfer, and once it's confirmed, the form links to it
 * on Solana Explorer; when only the wait for that confirmation fails, the
 * alert links to it. The fields are locked while sending. A successful send
 * clears the amount, so a second click can't repeat it. Editing a field hides
 * the result.
 */
export function SendSol({ account, asset }: SendSolProps) {
  const recipientId = useId();
  const amountId = useId();
  const [recipient, setRecipient] = useState('');
  const [recipientChecked, setRecipientChecked] = useState(false);
  const [amountText, setAmountText] = useState('');
  const { network } = useWalletClient().connection;
  const {
    transfer,
    fee,
    refusalMessage,
    isUnchecked,
    isCheckingRecipient,
    recipientFailed,
    isRecipientUnused,
    canSend,
    sendAction,
    clearResult,
    isSending,
    signature,
    error,
    unconfirmed,
  } = useSendSol(account, recipient, amountText, () => setAmountText(''));

  return (
    <form action={sendAction}>
      <FieldGroup className="gap-5">
        <div className="grid grid-cols-2 gap-4">
          {asset}
          <Field>
            <FieldLabel htmlFor={amountId}>Amount in SOL</FieldLabel>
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
          </Field>
        </div>

        <Field>
          <FieldLabel htmlFor={recipientId}>Recipient address</FieldLabel>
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
        </Field>

        {transfer && <TransferFee fee={fee.data} isError={fee.isError} />}

        {refusalMessage && (
          <Alert variant="destructive">
            <AlertDescription>{refusalMessage}</AlertDescription>
          </Alert>
        )}

        {recipientFailed && (
          <Alert variant="destructive">
            <AlertDescription>
              Could not check the recipient&apos;s address.
            </AlertDescription>
          </Alert>
        )}
        {isRecipientUnused && (
          <UnusedRecipientWarning
            asset="SOL"
            checked={recipientChecked}
            onCheckedChange={setRecipientChecked}
            disabled={isSending}
          />
        )}

        {error !== undefined && (
          <SendFailure error={error} unconfirmed={unconfirmed} />
        )}

        {/* Kept even when empty, taking no space: screen readers announce
            changes only to a status element that is already on the page. */}
        {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- React resets
            the form after a send, which replaces an <output>'s text and crashes
            the page */}
        <div role="status" className="empty:sr-only">
          {isCheckingRecipient && "Checking the recipient's address…"}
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
        </div>

        <Field>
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
        </Field>
      </FieldGroup>
    </form>
  );
}
