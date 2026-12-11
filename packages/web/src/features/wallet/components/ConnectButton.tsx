import React from 'react';
import type { UiWallet } from '../../../lib/wallet/client';
import { useConnectWallet } from '../../../lib/wallet/hooks/use-connect-wallet';

interface ConnectButtonProps {
  wallet: UiWallet;
  onConnectStart: () => void;
}

export function ConnectButton({
  wallet,
  onConnectStart,
}: ConnectButtonProps): React.JSX.Element {
  const { error, connectAction, isConnecting } = useConnectWallet(wallet);

  return (
    <form action={connectAction}>
      <button type="submit" disabled={isConnecting} onClick={onConnectStart}>
        <img src={wallet.icon} alt="" width={20} height={20} />
        Connect {wallet.name}
      </button>
      {error && <p role="alert">Could not connect: {error}</p>}
    </form>
  );
}
