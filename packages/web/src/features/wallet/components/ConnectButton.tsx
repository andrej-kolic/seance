import type { UiWallet } from '../../../lib/wallet/client';
import { useConnectWallet } from '../../../lib/wallet/hooks/use-connect-wallet';

interface ConnectButtonProps {
  wallet: UiWallet;
}

export function ConnectButton({ wallet }: ConnectButtonProps) {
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
