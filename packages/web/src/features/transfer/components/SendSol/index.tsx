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
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';

interface SendSolProps {
  account: UiWalletAccount;
  /** The picker of what to send, shown beside the amount. */
  asset: ReactNode;
}

/**
 * The send form: `asset` beside the amount field, a recipient field, the
 * network fee and a Send button. Send is disabled, with the reason shown,
 * when the network would refuse the transfer, and while the recipient's
 * balance it needs to check that is loading. The wallet asks the user to
 * approve the transfer, and once it's confirmed, the form links to it on
 * Solana Explorer; when only the wait for that confirmation fails, the alert
 * links to it. The fields are locked while sending. A successful send clears
 * the amount, so a second click can't repeat it. Editing a field hides the
 * result.
 */
export function SendSol({ account, asset }: SendSolProps) {
  const recipientId = useId();
  const amountId = useId();
  const [recipient, setRecipient] = useState('');
  const [amountText, setAmountText] = useState('');
  const { network } = useWalletClient().connection;
  const {
    transfer,
    fee,
    refusalMessage,
    isCheckingRecipient,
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

        {error !== undefined && (
          <SendFailure error={error} unconfirmed={unconfirmed} />
        )}

        <Field>
          <Button
            type="submit"
            disabled={
              !canSend ||
              !transfer ||
              refusalMessage !== null ||
              isCheckingRecipient ||
              isSending
            }
          >
            {canSend ? 'Send' : 'Wallet cannot send transactions'}
          </Button>

          {/* Kept even when empty, taking no space: screen readers announce
              changes only to a status element that is already on the page. */}
          <output className="empty:sr-only">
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
        </Field>
      </FieldGroup>
    </form>
  );
}
