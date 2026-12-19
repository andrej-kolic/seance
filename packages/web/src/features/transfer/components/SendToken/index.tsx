import { useId, useState, type ReactNode } from 'react';
import {
  Alert,
  AlertDescription,
  Button,
  Checkbox,
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  Input,
} from '@repo/ui';
import { explorerTransactionUrl, type TokenHolding } from '@repo/core';
import type { UiWalletAccount } from '../../../../lib/wallet/client';
import { formatSol } from '../../../../utils/amount';
import { shortenBase58 } from '../../../../utils/base58';
import { TransferFee } from '../TransferFee';
import { SendFailure } from '../SendFailure';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';
import { useSendToken } from './hooks/use-send-token';

interface SendTokenProps {
  account: UiWalletAccount;
  holding: TokenHolding;
  /** The picker of what to send, shown beside the amount. */
  asset: ReactNode;
}

/**
 * The form that sends `holding`'s token: `asset` beside the amount field, a
 * recipient field, the network fee, the cost of the recipient's new token
 * account when it has none, and a Send button. Like `SendSol`, Send is
 * disabled, with the reason shown, when the send would be refused or lose
 * the tokens, and while the recipient check or the cost of the recipient's
 * new token account loads. When the recipient address was never used, Send
 * also waits until the user ticks that they checked it. Once the send is
 * confirmed, the form links to it on Solana Explorer, as its alert does when
 * only the wait for that confirmation fails, and a successful send clears
 * the amount.
 */
export function SendToken({ account, holding, asset }: SendTokenProps) {
  const recipientId = useId();
  const amountId = useId();
  const checkedId = useId();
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
    <form action={sendAction}>
      <FieldGroup className="gap-5">
        <div className="grid grid-cols-2 gap-4">
          {asset}
          <Field>
            <FieldLabel htmlFor={amountId}>Amount</FieldLabel>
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
        {transfer && newAccountRent !== undefined && (
          <FieldDescription>
            Recipient&apos;s new token account: {formatSol(newAccountRent)}
          </FieldDescription>
        )}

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
        {rentFailed && (
          <Alert variant="destructive">
            <AlertDescription>
              Could not load what the recipient&apos;s new token account costs.
            </AlertDescription>
          </Alert>
        )}
        {isRecipientUnused && (
          <>
            <Alert variant="destructive">
              <AlertDescription>
                This address has no SOL and no transactions. If it is mistyped,
                no one can ever use the tokens you send to it.
              </AlertDescription>
            </Alert>
            <Field orientation="horizontal">
              <Checkbox
                id={checkedId}
                checked={recipientChecked}
                onCheckedChange={setRecipientChecked}
                disabled={isSending}
              />
              <FieldLabel htmlFor={checkedId}>I checked the address</FieldLabel>
            </Field>
          </>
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
              isUnchecked ||
              (isRecipientUnused && !recipientChecked) ||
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
