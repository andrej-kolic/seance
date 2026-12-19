import { useId, useState } from 'react';
import {
  Alert,
  AlertDescription,
  Button,
  Field,
  FieldGroup,
  FieldLabel,
  Textarea,
} from '@repo/ui';
import type { UiWalletAccount } from '../../../../lib/wallet/client';
import { useSignMessage } from '../../hooks/use-sign-message';
import { shortenBase58 } from '../../../../utils/base58';

const DEFAULT_MESSAGE = 'Hello from Seance';

interface SignMessageProps {
  account: UiWalletAccount;
}

/**
 * A message field three rows tall, where longer text scrolls, and a Sign
 * button: the wallet shows the text in its approval popup, and the page
 * checks the signature it returns. The result shows only while the field
 * holds the text that was signed, above the button, which stays at the
 * bottom of the card.
 */
export function SignMessage({ account }: SignMessageProps) {
  const fieldId = useId();
  const [message, setMessage] = useState(DEFAULT_MESSAGE);
  const { result: lastResult, signAction, isSigning } = useSignMessage(account);
  // A result belongs to the text it signed; editing the field hides it.
  const result = lastResult?.text === message ? lastResult : null;
  // The plugin looks the feature up on the account, not the wallet.
  const canSign = account.features.includes('solana:signMessage');

  return (
    <form action={signAction} className="h-full">
      <FieldGroup className="h-full gap-5">
        <Field>
          <FieldLabel htmlFor={fieldId}>Message</FieldLabel>
          <Textarea
            id={fieldId}
            rows={3}
            className="field-sizing-fixed"
            name="message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
        </Field>

        {result && 'error' in result && (
          <Alert variant="destructive">
            <AlertDescription>Could not sign: {result.error}</AlertDescription>
          </Alert>
        )}

        {result && 'signature' in result && (
          <p>
            <span className="font-mono" title={result.signature}>
              {shortenBase58(result.signature)}
            </span>{' '}
            {result.verified ? (
              'Verified'
            ) : (
              <span className="text-destructive">
                The signature does not match.
              </span>
            )}
          </p>
        )}

        <Field className="mt-auto">
          <Button
            type="submit"
            disabled={!canSign || isSigning || message === ''}
          >
            {canSign ? 'Sign' : 'Wallet cannot sign messages'}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
}
