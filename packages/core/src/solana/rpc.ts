/**
 * The one way every feature's API functions send a Solana RPC request, so a
 * failed request is logged the same way everywhere.
 */

import type { getLogger } from '@repo/commons';
import type { PendingRpcRequest } from '@solana/kit';
import { errorForLog } from './errors';

/**
 * Sends `request`, and logs it as `error` to `log` when it fails, such as
 * `getBalance failed SolanaError #8100002`, before throwing it. `label` names
 * the RPC method, such as `getBalance`: Kit's request doesn't expose it. No
 * address, amount or RPC URL goes in a log: an address ties the user to their
 * wallet, and an RPC URL can carry an API key.
 * @throws what `request` throws
 */
export async function sendRpc<T>(
  log: ReturnType<typeof getLogger>,
  label: string,
  request: PendingRpcRequest<T>,
): Promise<T> {
  try {
    return await request.send();
  } catch (error) {
    log.error(`${label} failed`, errorForLog(error));
    throw error;
  }
}
