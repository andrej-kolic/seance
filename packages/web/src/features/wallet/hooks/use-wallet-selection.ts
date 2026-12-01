import { useSelectedWalletAccount } from '@solana/react';
import { uiWalletAccountBelongsToUiWallet } from '@wallet-standard/react';

/**
 * The selected account and the wallet it belongs to, the wallets to choose
 * from, and `selectAccount` to change the selection. `wallet` is undefined
 * when the account's wallet is no longer installed.
 */
export function useWalletSelection() {
  const [account, selectAccount, wallets] = useSelectedWalletAccount();
  const wallet =
    account &&
    wallets.find((candidate) =>
      uiWalletAccountBelongsToUiWallet(account, candidate),
    );
  return { account, wallet, wallets, selectAccount };
}
