import React, { useState } from 'react';
import { useIsMutating } from '@tanstack/react-query';
import { Dialog } from '@repo/ui';
import { walletMutationKeys } from '@repo/core';
import {
  accountAddress,
  type UiWalletAccount,
} from '../../../lib/wallet/client';
import { useWalletClient } from '../../../lib/wallet/hooks/use-wallet-client';
import { SendSol } from './SendSol';

interface SendSolButtonProps {
  account: UiWalletAccount;
}

/**
 * A "Send SOL" button that opens the SOL send form in a dialog. Each opening
 * starts with an empty form; the dialog stays open after a send, showing its
 * result, until the user closes it. It can't be closed while a send runs, so
 * the send's result, such as a warning that it may still land, isn't lost.
 */
export function SendSolButton({
  account,
}: SendSolButtonProps): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(false);
  const { network } = useWalletClient();
  const isSending =
    useIsMutating({
      mutationKey: walletMutationKeys.sendSol(network, accountAddress(account)),
    }) > 0;

  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>
        Send SOL
      </button>
      {isOpen && (
        <Dialog
          title="Send SOL"
          canClose={!isSending}
          onClose={() => setIsOpen(false)}
        >
          <SendSol account={account} />
        </Dialog>
      )}
    </>
  );
}
