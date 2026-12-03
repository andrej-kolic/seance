/**
 * Solana RPC calls, one function each, RPC URL first. A relative URL such as
 * `/api` works only in the browser.
 * Why `@solana/kit`:
 * docs/decisions/0030-wallets-connect-through-kit-plugin-wallet.md
 */

import { address, createSolanaRpc, type Lamports } from '@solana/kit';

const RECENT_TRANSACTIONS_LIMIT = 10;

/**
 * The balance of the account at `accountAddress`, in lamports (a billionth of a
 * SOL each); 0 for an account the chain has never seen. Kit's `lamportsToSol`
 * turns it into SOL.
 * @throws when `accountAddress` is not a Solana address, the request fails or
 *   the RPC replies with an error
 */
export async function getBalance(
  rpcUrl: string,
  accountAddress: string,
): Promise<Lamports> {
  const { value } = await createSolanaRpc(rpcUrl)
    .getBalance(address(accountAddress))
    .send();
  return value;
}

/**
 * The newest transactions that touched the account at `accountAddress`, newest
 * first, at most 10 of them, as Kit's rows: `signature`, `blockTime` (seconds,
 * or null), `err` (null when it succeeded) and more. Empty for an account the
 * chain has never seen.
 * @throws when `accountAddress` is not a Solana address, the request fails or
 *   the RPC replies with an error
 */
export async function getRecentTransactions(
  rpcUrl: string,
  accountAddress: string,
) {
  // Kit's rows, not a model of our own, as Solana Explorer and the Solana
  // templates do; the web page converts `blockTime` and `err` itself. A second
  // client, such as a mobile app, would repeat that: then move it here.
  return createSolanaRpc(rpcUrl)
    .getSignaturesForAddress(address(accountAddress), {
      limit: RECENT_TRANSACTIONS_LIMIT,
    })
    .send();
}
