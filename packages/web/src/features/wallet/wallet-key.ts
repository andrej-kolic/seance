import type { UiWallet } from '../../lib/wallet/client';

const walletKeys = new WeakMap<UiWallet, number>();
let nextWalletKey = 0;

/**
 * A React key for `wallet` in a list of wallets. Two wallets may share a name,
 * so the key comes from the wallet's handle: the plugin reuses it until the
 * wallet's accounts, chains or features change.
 */
export function walletKey(wallet: UiWallet): number {
  let key = walletKeys.get(wallet);
  if (key === undefined) {
    key = nextWalletKey++;
    walletKeys.set(wallet, key);
  }
  return key;
}
