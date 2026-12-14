/**
 * The wallet client for one Solana network: finds the browser's wallets,
 * connects one, saves it in `localStorage` to reconnect on the next visit, and
 * sends transactions the connected wallet signs through the network's RPC.
 * Each client is bound to one network, so switching networks builds a new one
 * (`WalletClientProvider`).
 * Why this plugin:
 * docs/decisions/0004-wallets-connect-through-kit-plugin-wallet.md
 * Why the header picks the network:
 * docs/decisions/0011-header-picks-network-and-wallet-on-every-page.md
 */

import { address, createClient, extendClient, type Address } from '@solana/kit';
import {
  rpcGetMinimumBalance,
  rpcTransactionPlanner,
  rpcTransactionPlanSendingExecutor,
  rpcTransactionPlanSigningExecutor,
} from '@solana/kit-plugin-rpc';
import { walletSigner, type WalletState } from '@solana/kit-plugin-wallet';
import { SOLANA_CHAINS, type SolanaConnection } from '@repo/core';

/**
 * A wallet client for `connection`'s network, carrying the connection: code
 * that calls the RPC reads it from the client in use, never from the network
 * store, which changes one render before the new client is published.
 * `client.sendTransaction` needs a connected wallet that signs transactions,
 * and confirms each send through the connection's subscriptions.
 */
export function createWalletClient(connection: SolanaConnection) {
  return (
    createClient()
      .use(walletSigner({ chain: SOLANA_CHAINS[connection.network] }))
      // Version 0, not the plugin's default 1: not every wallet signs version
      // 1, and a transfer doesn't need its larger size. Why:
      // docs/decisions/0007-send-version-0-transactions.md
      // solanaRpc() takes addresses only; built from its parts, the client
      // sends through the connection, so a mocked network answers in memory.
      .use((client) =>
        extendClient(client, {
          rpc: connection.rpc,
          rpcSubscriptions: connection.rpcSubscriptions,
        }),
      )
      .use(rpcGetMinimumBalance())
      .use(rpcTransactionPlanner({ version: 0 }))
      .use(rpcTransactionPlanSigningExecutor())
      .use(rpcTransactionPlanSendingExecutor())
      .use((client) => extendClient(client, { connection }))
  );
}

export type WalletClient = ReturnType<typeof createWalletClient>;
export type UiWallet = WalletState['wallets'][number];
export type UiWalletAccount = NonNullable<WalletState['connected']>['account'];

/**
 * The address of `account` as Kit's `Address`, for the `@repo/core` calls
 * that take one. It never throws: the wallet plugin drops any account whose
 * `publicKey` does not encode its `address`, so a connected account's address
 * is always valid.
 */
export function accountAddress(account: UiWalletAccount): Address {
  return address(account.address);
}

// The plugin signs with either feature, and looks it up on the account.
const SIGNING_FEATURES = [
  'solana:signTransaction',
  'solana:signAndSendTransaction',
];

/** Whether the wallet of `account` can sign the transactions the page sends. */
export function canSignTransactions(account: UiWalletAccount): boolean {
  return account.features.some((feature) => SIGNING_FEATURES.includes(feature));
}
