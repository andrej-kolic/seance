/**
 * The wallet client for one Solana network: finds the browser's wallets,
 * connects one, and saves it in `localStorage` to reconnect on the next visit.
 * Each client is bound to one network, so switching networks builds a new one
 * (`WalletClientProvider`).
 * Why this plugin:
 * docs/decisions/0030-wallets-connect-through-kit-plugin-wallet.md
 * Why the page picks the network:
 * docs/decisions/0031-page-picks-the-solana-network.md
 */

import { createClient, extendClient } from '@solana/kit';
import {
  walletWithoutSigner,
  type WalletState,
} from '@solana/kit-plugin-wallet';
import {
  SOLANA_DEVNET_CHAIN,
  SOLANA_MAINNET_CHAIN,
  SOLANA_TESTNET_CHAIN,
  type SolanaChain,
} from '@solana/wallet-standard-chains';
import type { SolanaNetwork } from '@repo/core';

const CHAINS = {
  devnet: SOLANA_DEVNET_CHAIN,
  testnet: SOLANA_TESTNET_CHAIN,
  mainnet: SOLANA_MAINNET_CHAIN,
} as const satisfies Record<SolanaNetwork, SolanaChain>;

/**
 * A wallet client for `network`, carrying the network and its RPC address:
 * code that calls the RPC reads them from the client in use, never from the
 * setting, which changes one render before the new client is published.
 */
export function createWalletClient(network: SolanaNetwork, rpcUrl: string) {
  return createClient()
    .use(walletWithoutSigner({ chain: CHAINS[network] }))
    .use((client) => extendClient(client, { network, rpcUrl }));
}

export type WalletClient = ReturnType<typeof createWalletClient>;
export type UiWallet = WalletState['wallets'][number];
export type UiWalletAccount = NonNullable<WalletState['connected']>['account'];
