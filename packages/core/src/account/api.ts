/**
 * The account's Solana RPC calls: its balance, recent transactions and
 * tokens, one function each, RPC URL first. A relative URL such as `/api`
 * works only in the browser.
 * Why `@solana/kit`:
 * docs/decisions/0004-wallets-connect-through-kit-plugin-wallet.md
 *
 * Each function logs its start and end as `debug` to the `core:account:api`
 * logger (`loading balance`, `loaded balance`), and every failed RPC request
 * as `error` (`getBalance failed SolanaError #8100002`) before throwing it.
 */

import { getLogger } from '@repo/commons';
import {
  createSolanaRpc,
  type Address,
  type Lamports,
  type PendingRpcRequest,
  type Signature,
} from '@solana/kit';
import { TOKEN_PROGRAM_ADDRESS } from '@solana-program/token';
import type { SolanaNetwork } from '../solana/networks';
import { sendRpc } from '../solana/rpc';
import type { TokenHolding } from './token-holding';
import { getTokenInfo } from './token-info';

const log = getLogger('core:account:api');

const RECENT_TRANSACTIONS_LIMIT = 10;

const send = <T>(label: string, request: PendingRpcRequest<T>) =>
  sendRpc(log, label, request);

/**
 * The balance of the account at `accountAddress`, in lamports (a billionth of a
 * SOL each); 0 for an account the chain has never seen. Kit's `lamportsToSol`
 * turns it into SOL.
 * @throws when the request fails or the RPC replies with an error
 */
export async function getBalance(
  rpcUrl: string,
  accountAddress: Address,
): Promise<Lamports> {
  log.debug('loading balance');
  const { value } = await send(
    'getBalance',
    createSolanaRpc(rpcUrl).getBalance(accountAddress),
  );
  log.debug('loaded balance');
  return value;
}

/**
 * One transaction that touched an account. A failed one:
 *
 * ```ts
 * {
 *   signature: '5VER…kQUW',
 *   // 2025-12-03T10:00:00Z in milliseconds since 1970, null if the RPC
 *   // doesn't know
 *   time: 1_764_756_000_000,
 *   failed: true,
 * }
 * ```
 */
export interface RecentTransaction {
  readonly signature: Signature;
  readonly time: number | null;
  readonly failed: boolean;
}

/**
 * The newest transactions that touched the account at `accountAddress`, newest
 * first, at most 10 of them. Empty for an account the chain has never seen.
 * @throws when the request fails or the RPC replies with an error
 */
export async function getRecentTransactions(
  rpcUrl: string,
  accountAddress: Address,
): Promise<RecentTransaction[]> {
  log.debug('loading recent transactions');
  const rows = await send(
    'getSignaturesForAddress',
    createSolanaRpc(rpcUrl).getSignaturesForAddress(accountAddress, {
      limit: RECENT_TRANSACTIONS_LIMIT,
    }),
  );
  log.debug('loaded recent transactions', rows.length);
  return rows.map(({ signature, blockTime, err }) => ({
    signature,
    // The RPC gives the time in seconds since 1970.
    time: blockTime === null ? null : Number(blockTime) * 1000,
    failed: err !== null,
  }));
}

/**
 * Returns the tokens of the Token program, the program that keeps track of
 * SPL tokens such as USDC, that the account at `accountAddress` holds, one
 * per token, sorted by mint address, with the name, symbol and logo of each
 * token that the app knows on `network`. For 12.5 devnet USDC:
 *
 * ```ts
 * {
 *   source: 'Bp3k…', // the account that holds this token for its owner
 *   mint: '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU',
 *   decimals: 6,
 *   amount: 12_500_000n, // in the token's smallest unit
 *   info: { name: 'USD Coin', symbol: 'USDC', logo: 'usdc' },
 * }
 * ```
 *
 * When the account has emptied a token, the token stays, with an amount of
 * 0n. When the chain has never seen the account, the function returns `[]`.
 * Token-2022, the newer token program, has a different address, so its tokens
 * are not returned.
 * @throws when the request fails or the RPC replies with an error
 */
export async function getTokenHoldings(
  rpcUrl: string,
  network: SolanaNetwork,
  accountAddress: Address,
): Promise<TokenHolding[]> {
  log.debug('loading token holdings');
  const { value } = await send(
    'getTokenAccountsByOwner',
    createSolanaRpc(rpcUrl).getTokenAccountsByOwner(
      accountAddress,
      { programId: TOKEN_PROGRAM_ADDRESS },
      { encoding: 'jsonParsed' },
    ),
  );
  log.debug('loaded token holdings', value.length);
  return (
    value
      .map(({ pubkey, account }) => {
        const { mint, tokenAmount } = account.data.parsed.info;
        const info = getTokenInfo(network, mint);
        return {
          source: pubkey,
          mint,
          decimals: tokenAmount.decimals,
          amount: BigInt(tokenAmount.amount),
          ...(info && { info }),
        };
      })
      // The RPC returns the tokens in no fixed order, so without sorting, a
      // list on screen could change order each time it reloads.
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts the new array `map` made; core's TypeScript lib has no `toSorted`
      .sort((a, b) => compareMints(a.mint, b.mint))
  );
}

// Compares by character code instead of with `localeCompare`, so the order is
// the same in every language: '4zMM…' comes before 'Es9v…'.
function compareMints(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}
