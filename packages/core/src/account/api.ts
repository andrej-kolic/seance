/**
 * The account's Solana RPC calls: its balance, a page of its transactions,
 * what one transaction did to it, and its tokens, one function each, the
 * network's connection first.
 * Why `@solana/kit`:
 * docs/decisions/0004-wallets-connect-through-kit-plugin-wallet.md
 *
 * Each function logs its start and end as `debug` to the `core:account:api`
 * logger (`loading balance`, `loaded balance`), and every failed RPC request
 * as `error` (`getBalance failed SolanaError #8100002`) before throwing it.
 */

import { getLogger } from '@repo/commons';
import {
  type Address,
  type Lamports,
  type PendingRpcRequest,
  type Signature,
} from '@solana/kit';
import { TOKEN_PROGRAM_ADDRESS } from '@solana-program/token';
import type { SolanaConnection } from '../solana/connection';
import { sendRpc } from '../solana/rpc';
import type { TokenHolding } from './token-holding';
import { getTokenInfo } from './token-info';
import { transferOf, type Transfer } from './transfer';

const log = getLogger('core:account:api');

const send = <T>(label: string, request: PendingRpcRequest<T>) =>
  sendRpc(log, label, request);

/**
 * The balance of the account at `accountAddress`, in lamports (a billionth of a
 * SOL each); 0 for an account the chain has never seen. Kit's `lamportsToSol`
 * turns it into SOL.
 * @throws when the request fails or the RPC replies with an error
 */
export async function getBalance(
  connection: SolanaConnection,
  accountAddress: Address,
): Promise<Lamports> {
  log.debug('loading balance');
  const { value } = await send(
    'getBalance',
    connection.rpc.getBalance(accountAddress),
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
 * Where the next page of transactions starts: for each address still to read,
 * the oldest signature already shown, or null to start at the newest. An
 * address with no older transactions is left out.
 * @example
 * [{ address: '9WzD…', before: '5VER…' }, { address: 'Bp3k…', before: null }]
 */
export type TransactionCursor = readonly {
  readonly address: Address;
  readonly before: Signature | null;
}[];

/** One page of an account's transactions, newest first. */
export interface TransactionPage {
  readonly transactions: readonly RecentTransaction[];
  /** Null when there are no older transactions. */
  readonly next: TransactionCursor | null;
}

/** How many transactions a page holds. */
export const TRANSACTION_PAGE_SIZE = 5;

interface SignatureRow {
  readonly signature: Signature;
  readonly slot: bigint;
  readonly blockTime: bigint | null;
  readonly err: unknown;
}

// Newest first: by slot, then by time, a row without a time last.
function newestFirst(a: SignatureRow, b: SignatureRow): number {
  if (a.slot !== b.slot) return a.slot > b.slot ? -1 : 1;
  const aTime = a.blockTime ?? -1n;
  const bTime = b.blockTime ?? -1n;
  if (aTime === bTime) return 0;
  return aTime > bTime ? -1 : 1;
}

/**
 * The cursor of a page that reads `addresses` from their newest transaction:
 * the account's address and the addresses of its token accounts. A token
 * transfer names the recipient's token account, not its wallet, so the
 * wallet's own list misses every token it received.
 */
export function firstTransactionCursor(
  addresses: readonly Address[],
): TransactionCursor {
  return addresses.map((address) => ({ address, before: null }));
}

/**
 * The next 5 transactions of the addresses in `cursor`, newest first, each
 * once, and the cursor of the page after it. Each address costs one
 * `getSignaturesForAddress` request.
 * @throws when a request fails or the RPC replies with an error
 */
export async function getTransactionPage(
  connection: SolanaConnection,
  cursor: TransactionCursor,
): Promise<TransactionPage> {
  log.debug('loading transactions', cursor.length);
  const lists = await Promise.all(
    cursor.map(async ({ address, before }) => ({
      address,
      before,
      rows: await send(
        'getSignaturesForAddress',
        connection.rpc.getSignaturesForAddress(address, {
          limit: TRANSACTION_PAGE_SIZE,
          ...(before !== null && { before }),
        }),
      ),
    })),
  );

  const bySignature = new Map<Signature, SignatureRow>();
  for (const { rows } of lists)
    for (const row of rows) bySignature.set(row.signature, row);
  const page = [...bySignature.values()]
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts the new array the spread made; core's TypeScript lib has no `toSorted`
    .sort(newestFirst)
    .slice(0, TRANSACTION_PAGE_SIZE);
  const shown = new Set(page.map(({ signature }) => signature));

  // Each address continues after its newest rows that this page shows; the
  // rest it returned are read again for the next page.
  const next = lists.flatMap(({ address, before, rows }) => {
    const firstLeft = rows.findIndex(({ signature }) => !shown.has(signature));
    const count = firstLeft < 0 ? rows.length : firstLeft;
    if (count === rows.length && rows.length < TRANSACTION_PAGE_SIZE) return [];
    return [{ address, before: rows[count - 1]?.signature ?? before }];
  });
  log.debug('loaded transactions', page.length);
  return {
    transactions: page.map(({ signature, blockTime, err }) => ({
      signature,
      // The RPC gives the time in seconds since 1970.
      time: blockTime === null ? null : Number(blockTime) * 1000,
      failed: err !== null,
    })),
    next: next.length === 0 ? null : next,
  };
}

/**
 * What the transaction `signature` did to the account at `accountAddress`:
 * sent or received, how much of SOL or which token, and to or from whom.
 * Null when the RPC no longer has the transaction.
 * @throws when the request fails or the RPC replies with an error
 */
export async function getTransfer(
  connection: SolanaConnection,
  accountAddress: Address,
  signature: Signature,
): Promise<Transfer | null> {
  log.debug('loading transfer');
  const transaction = await send(
    'getTransaction',
    connection.rpc.getTransaction(signature, {
      encoding: 'jsonParsed',
      // Without it, the RPC refuses every transaction in the newer format.
      maxSupportedTransactionVersion: 0,
    }),
  );
  log.debug('loaded transfer');
  const meta = transaction?.meta;
  if (!transaction || !meta) return null;
  return transferOf(
    accountAddress,
    {
      accountKeys: transaction.transaction.message.accountKeys.map(
        ({ pubkey }) => pubkey,
      ),
      fee: meta.fee,
      preBalances: meta.preBalances,
      postBalances: meta.postBalances,
      preTokenBalances: meta.preTokenBalances ?? [],
      postTokenBalances: meta.postTokenBalances ?? [],
    },
    (mint) => getTokenInfo(connection.network, mint),
  );
}

/**
 * Returns the tokens of the Token program, the program that keeps track of
 * SPL tokens such as USDC, that the account at `accountAddress` holds, one
 * per token, with the name, symbol and logo of each token that the app knows
 * on the connection's network. The tokens the app knows come first, then the
 * rest, each group sorted by mint address. For 12.5 devnet USDC:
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
  connection: SolanaConnection,
  accountAddress: Address,
): Promise<TokenHolding[]> {
  log.debug('loading token holdings');
  const { value } = await send(
    'getTokenAccountsByOwner',
    connection.rpc.getTokenAccountsByOwner(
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
        const info = getTokenInfo(connection.network, mint);
        return {
          source: pubkey,
          mint,
          decimals: tokenAmount.decimals,
          amount: BigInt(tokenAmount.amount),
          ...(info && { info }),
        };
      })
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts the new array `map` made; core's TypeScript lib has no `toSorted`
      .sort(compareHoldings)
  );
}

// Known tokens first, so a client that shows only the first few, such as the
// dashboard's 5, shows USDC before any airdropped spam; the app has no prices
// to sort by value as wallets do. Within each group by mint, because the RPC
// returns the tokens in no fixed order, and a list on screen must not change
// order each time it reloads.
function compareHoldings(a: TokenHolding, b: TokenHolding): number {
  if (Boolean(a.info) !== Boolean(b.info)) return a.info ? -1 : 1;
  return compareMints(a.mint, b.mint);
}

// Compares by character code instead of with `localeCompare`, so the order is
// the same in every language: '4zMM…' comes before 'Es9v…'.
function compareMints(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}
