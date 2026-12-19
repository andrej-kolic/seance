import { getWalletForHandle } from '@wallet-standard/ui-registry';
import type { UiWallet } from '../../lib/wallet/client';

const walletKeys = new WeakMap<object, number>();
let nextWalletKey = 0;

/**
 * A number that names the installed wallet behind `wallet`, for a React key
 * or to tell whether two `UiWallet`s are the same wallet. It stays the same
 * when the plugin hands out a new `UiWallet` because the wallet's accounts,
 * chains or features changed, as a failed connect can. The wallet's name
 * would not do: two wallets may share one.
 */
export function walletKey(wallet: UiWallet): number {
  const installed = getWalletForHandle(wallet);
  let key = walletKeys.get(installed);
  if (key === undefined) {
    key = nextWalletKey++;
    walletKeys.set(installed, key);
  }
  return key;
}
