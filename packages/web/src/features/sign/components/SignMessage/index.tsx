import { useId, useState } from 'react';
import { Button, Input } from '@repo/ui';
import type { UiWalletAccount } from '../../../../lib/wallet/client';
import { useSignMessage } from '../../hooks/use-sign-message';
import { shortenBase58 } from '../../../../utils/base58';
import { signFormClass } from '../../sign-form-class';

const DEFAULT_MESSAGE = 'Hello from Seance';

interface SignMessageProps {
  account: UiWalletAccount;
}

/**
 * A message field and a Sign button: the wallet shows the text in its approval
 * popup, and the page checks the signature it returns. The result shows only
 * while the field holds the text that was signed.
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
    <form action={signAction} className={signFormClass}>
      <label htmlFor={fieldId}>Message</label>
      <Input
        className="max-w-sm"
        id={fieldId}
        name="message"
        value={message}
        onChange={(event) => setMessage(event.target.value)}
      />

      <Button type="submit" disabled={!canSign || isSigning || message === ''}>
        {canSign ? 'Sign' : 'Wallet cannot sign messages'}
      </Button>

      {result && 'error' in result && (
        <p role="alert" className="basis-full text-destructive">
          Could not sign: {result.error}
        </p>
      )}

      {result && 'signature' in result && (
        <p className="basis-full">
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
    </form>
  );
}
