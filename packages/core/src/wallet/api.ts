/**
 * Solana RPC calls, one function each, RPC URL first. A relative URL such as
 * `/api` works only in the browser.
 * Why `@solana/kit`:
 * docs/decisions/0030-wallets-connect-through-kit-plugin-wallet.md
 */

import { address, createSolanaRpc, type Lamports } from '@solana/kit';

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
