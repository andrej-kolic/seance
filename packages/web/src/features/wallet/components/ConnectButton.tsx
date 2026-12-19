import { Alert, AlertDescription, Button } from '@repo/ui';
import type { UiWallet } from '../../../lib/wallet/client';
import type { ConnectAttempt } from '../../../lib/wallet/hooks/use-connect-wallet';
import { walletKey } from '../wallet-key';

interface ConnectButtonProps {
  wallet: UiWallet;
  /** The words before the wallet's name. */
  label: 'Connect' | 'Switch to';
  /** The menu's last connect attempt, which may be for another wallet. */
  attempt: ConnectAttempt | null;
  onConnect: (wallet: UiWallet) => Promise<void>;
}

/**
 * A menu row that connects `wallet`, such as "Connect Phantom", or "Switch to
 * Solflare" when another wallet is connected. When `wallet` refuses, the reason
 * shows under the row. The menu holds the attempt, because this row is gone
 * while the menu is closed.
 */
export function ConnectButton({
  wallet,
  label,
  attempt,
  onConnect,
}: ConnectButtonProps) {
  const ownAttempt =
    attempt && walletKey(attempt.wallet) === walletKey(wallet) ? attempt : null;

  return (
    <div>
      <Button
        type="button"
        variant="ghost"
        className="w-full justify-start"
        disabled={ownAttempt?.error === null}
        onClick={() => void onConnect(wallet)}
      >
        <img src={wallet.icon} alt="" width={16} height={16} />
        <span className="truncate" title={wallet.name}>
          {label} {wallet.name}
        </span>
      </Button>
      {ownAttempt?.error != null && (
        <Alert variant="destructive">
          <AlertDescription>
            Could not connect: {ownAttempt.error}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
