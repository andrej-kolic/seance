import { useActionState } from 'react';
import {
  address,
  getBase58Decoder,
  getPublicKeyFromAddress,
  getUtf8Encoder,
  isAbortError,
  verifySignature,
} from '@solana/kit';
import type { UiWalletAccount } from '../client';
import { useWalletClient } from '../WalletClientProvider';

// `text` is what was signed, so a caller can drop a result the field no
// longer matches.
type SignResult =
  | { text: string; signature: string; verified: boolean }
  | { text: string; error: string }
  | null;

/**
 * A form action that asks the connected wallet to sign the form's `message`
 * field as UTF-8 text, then checks the signature against `account`'s public
 * key. A refusal or failure becomes `error`, the wallet's own message.
 * `useActionState`, not `useMutation`: signing changes no server data
 * (docs/decisions/0004-wallets-connect-through-kit-plugin-wallet.md).
 */
export function useSignMessage(account: UiWalletAccount) {
  const walletClient = useWalletClient();
  const [result, signAction, isSigning] = useActionState(
    async (_previous: SignResult, form: FormData): Promise<SignResult> => {
      const field = form.get('message');
      const text = typeof field === 'string' ? field : '';
      const message = getUtf8Encoder().encode(text);
      try {
        const signature = await walletClient.wallet.signMessage(message);
        const publicKey = await getPublicKeyFromAddress(
          address(account.address),
        );
        return {
          text,
          signature: getBase58Decoder().decode(signature),
          verified: await verifySignature(publicKey, signature, message),
        };
      } catch (cause) {
        if (isAbortError(cause)) return null;
        return {
          text,
          error: cause instanceof Error ? cause.message : String(cause),
        };
      }
    },
    null,
  );
  return { result, signAction, isSigning };
}
