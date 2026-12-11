import React, { useState } from 'react';
import { useIsMutating } from '@tanstack/react-query';
import { Dialog } from '@repo/ui';
import {
  hasTokensToSend,
  walletMutationKeys,
  type TokenHolding,
} from '@repo/core';
import {
  accountAddress,
  type UiWalletAccount,
} from '../../../lib/wallet/client';
import { useWalletClient } from '../../../lib/wallet/hooks/use-wallet-client';
import { SendToken } from './SendToken';

interface SendTokenButtonProps {
  account: UiWalletAccount;
  holding: TokenHolding;
  // The token's name as its row shows it, such as `USD Coin` or `Es9v…wNYB`.
  label: string;
}

/**
 * A Send button that opens the send form of `holding`'s token in a dialog
 * titled "Send USD Coin". With no tokens to send, it shows no button, but a
 * dialog that is open stays open, so a send that empties the token still
 * shows its result. Each opening starts with an empty form. It can't be
 * closed while a send runs, so the send's result isn't lost.
 */
export function SendTokenButton({
  account,
  holding,
  label,
}: SendTokenButtonProps): React.JSX.Element | null {
  const [isOpen, setIsOpen] = useState(false);
  const { network } = useWalletClient();
  const isSending =
    useIsMutating({
      mutationKey: walletMutationKeys.sendToken(
        network,
        accountAddress(account),
        holding.mint,
      ),
    }) > 0;

  if (!isOpen && !hasTokensToSend(holding)) return null;

  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>
        Send
      </button>
      {isOpen && (
        <Dialog
          title={`Send ${label}`}
          canClose={!isSending}
          onClose={() => setIsOpen(false)}
        >
          <SendToken account={account} holding={holding} />
        </Dialog>
      )}
    </>
  );
}
