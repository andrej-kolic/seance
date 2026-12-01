import React from 'react';
import type { UiWallet, UiWalletAccount } from '@wallet-standard/react';
import { useConnectWallet } from './hooks/use-connect-wallet';

type ConnectButtonProps = {
  wallet: UiWallet;
  onConnected: (account: UiWalletAccount) => void;
};

export function ConnectButton({
  wallet,
  onConnected,
}: ConnectButtonProps): React.JSX.Element {
  const { error, connectAction, isConnecting } = useConnectWallet(
    wallet,
    onConnected,
  );

  return (
    <form action={connectAction}>
      <button type="submit" disabled={isConnecting}>
        <img src={wallet.icon} alt="" width={20} height={20} />
        Connect {wallet.name}
      </button>
      {error && <p role="alert">Could not connect: {error}</p>}
    </form>
  );
}
