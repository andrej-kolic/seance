import React from 'react';
import type { UiWallet } from '@wallet-standard/react';
import { useConnectWallet } from './hooks/use-connect-wallet';

type ConnectButtonProps = { wallet: UiWallet };

export function ConnectButton({
  wallet,
}: ConnectButtonProps): React.JSX.Element {
  const { error, connectAction, isConnecting } = useConnectWallet(wallet);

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
