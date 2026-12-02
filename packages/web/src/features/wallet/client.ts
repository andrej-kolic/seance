/**
 * The devnet wallet client: finds the browser's wallets, connects one, and
 * saves it in `localStorage` to reconnect on the next visit.
 * Why this plugin:
 * docs/decisions/0030-wallets-connect-through-kit-plugin-wallet.md
 */

import { createClient } from '@solana/kit';
import {
  walletWithoutSigner,
  type WalletState,
} from '@solana/kit-plugin-wallet';
import { SOLANA_DEVNET_CHAIN } from '@solana/wallet-standard-chains';

export const walletClient = createClient().use(
  walletWithoutSigner({ chain: SOLANA_DEVNET_CHAIN }),
);

export type UiWallet = WalletState['wallets'][number];
export type UiWalletAccount = NonNullable<WalletState['connected']>['account'];
