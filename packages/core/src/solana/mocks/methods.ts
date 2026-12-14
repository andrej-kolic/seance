/**
 * The fake RPC's Solana methods, with no MSW code, so the in-app mock's
 * in-memory connection (`../../mocks/connection.ts`) loads them without MSW.
 */

import { ACCOUNT_METHODS } from './account-methods';
import type { RpcMethods } from './json-rpc';
import { TRANSACTION_METHODS } from './transaction-methods';

/**
 * The methods of the account and its sends. A feature that answers more, such
 * as the NFTs' `getAssetsByOwner`, adds its own table to these in
 * `../../mocks/rpc-methods.ts`. The subscriptions that confirm a send,
 * `signatureSubscribe` and `slotSubscribe`, are answered in
 * `./rpc-subscriptions.ts`.
 */
export const SOLANA_METHODS = {
  ...ACCOUNT_METHODS,
  ...TRANSACTION_METHODS,
} satisfies RpcMethods;
