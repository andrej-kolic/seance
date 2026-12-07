/**
 * Solana RPC calls, one function each, RPC URL first. A relative URL such as
 * `/api` works only in the browser.
 * Why `@solana/kit`:
 * docs/decisions/0004-wallets-connect-through-kit-plugin-wallet.md
 */

import {
  appendTransactionMessageInstructionPlan,
  compileTransactionMessage,
  createNoopSigner,
  createSolanaRpc,
  createTransactionMessage,
  getBase64Decoder,
  getCompiledTransactionMessageEncoder,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  type Address,
  type InstructionPlan,
  type Lamports,
  type Signature,
  type TransactionMessageBytesBase64,
} from '@solana/kit';
import { SYSTEM_PROGRAM_ADDRESS } from '@solana-program/system';
import {
  findAssociatedTokenPda,
  TOKEN_PROGRAM_ADDRESS,
} from '@solana-program/token';
import type { SolanaNetwork } from './networks';
import { solTransferInstructionPlan } from './sol-transfer';
import { getTokenInfo } from './token-info';
import {
  tokenTransferInstructionPlan,
  type TokenHolding,
  type TokenRecipient,
  type TokenTransfer,
} from './token-transfer';

const RECENT_TRANSACTIONS_LIMIT = 10;

// The size, in bytes, of a Token program token account.
const TOKEN_ACCOUNT_SIZE = 165n;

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
  const { value } = await createSolanaRpc(rpcUrl)
    .getBalance(accountAddress)
    .send();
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
export type RecentTransaction = Readonly<{
  signature: Signature;
  time: number | null;
  failed: boolean;
}>;

/**
 * The newest transactions that touched the account at `accountAddress`, newest
 * first, at most 10 of them. Empty for an account the chain has never seen.
 * @throws when the request fails or the RPC replies with an error
 */
export async function getRecentTransactions(
  rpcUrl: string,
  accountAddress: Address,
): Promise<RecentTransaction[]> {
  const rows = await createSolanaRpc(rpcUrl)
    .getSignaturesForAddress(accountAddress, {
      limit: RECENT_TRANSACTIONS_LIMIT,
    })
    .send();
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
  const { value } = await createSolanaRpc(rpcUrl)
    .getTokenAccountsByOwner(
      accountAddress,
      { programId: TOKEN_PROGRAM_ADDRESS },
      { encoding: 'jsonParsed' },
    )
    .send();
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

/**
 * The network fee, in lamports, for sending `amount` lamports from `from` to
 * `to` in one transaction, as the RPC prices it now. Signing adds nothing to
 * it, so it needs no wallet.
 * @throws when the request fails, the RPC replies with an error or has no
 *   price for the message
 */
export async function getSolTransferFee(
  rpcUrl: string,
  from: Address,
  to: Address,
  amount: Lamports,
): Promise<Lamports> {
  return getMessageFee(
    rpcUrl,
    from,
    solTransferInstructionPlan(createNoopSigner(from), {
      destination: to,
      amount,
    }),
  );
}

/**
 * The network fee, in lamports, for sending `transfer` of `holding`'s token
 * from `from`, as the RPC prices it now. Like `getSolTransferFee`, it needs no
 * wallet. It leaves out the rent of a token account the send creates; see
 * `getTokenAccountRent`.
 * @throws when the request fails, the RPC replies with an error or has no
 *   price for the message
 */
export async function getTokenTransferFee(
  rpcUrl: string,
  from: Address,
  holding: TokenHolding,
  transfer: TokenTransfer,
): Promise<Lamports> {
  const plan = await tokenTransferInstructionPlan(
    createNoopSigner(from),
    holding,
    transfer,
  );
  return getMessageFee(rpcUrl, from, plan);
}

// Asks the RPC for the fee of one transaction that `feePayer` pays for and
// that runs the instructions in `plan`.
async function getMessageFee(
  rpcUrl: string,
  feePayer: Address,
  plan: InstructionPlan,
): Promise<Lamports> {
  const rpc = createSolanaRpc(rpcUrl);
  const { value: latestBlockhash } = await rpc.getLatestBlockhash().send();
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (draft) => setTransactionMessageFeePayer(feePayer, draft),
    (draft) =>
      setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, draft),
    (draft) => appendTransactionMessageInstructionPlan(plan, draft),
  );
  const bytes = getCompiledTransactionMessageEncoder().encode(
    compileTransactionMessage(message),
  );
  const { value: fee } = await rpc
    .getFeeForMessage(
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the base64 of compiled message bytes is what the type names
      getBase64Decoder().decode(bytes) as TransactionMessageBytesBase64,
    )
    .send();
  // Null when the blockhash expired between the two calls.
  if (fee === null) throw new Error('The RPC could not price the transfer.');
  return fee;
}

/**
 * Checks the address `recipient` before a send of the token `mint`. For a
 * wallet that was never used, it returns:
 *
 * ```ts
 * {
 *   isWallet: true, // no program owns it, so its key can move the tokens
 *   tokenAccount: '7xKX…', // its token account for the mint
 *   hasTokenAccount: false, // the send creates the wallet's token account
 *   isUnused: true, // no SOL, no transactions: maybe a typo
 * }
 * ```
 * @throws when a request fails or the RPC replies with an error
 */
export async function getTokenRecipient(
  rpcUrl: string,
  recipient: Address,
  mint: Address,
): Promise<TokenRecipient> {
  const rpc = createSolanaRpc(rpcUrl);
  const [tokenAccount] = await findAssociatedTokenPda({
    owner: recipient,
    mint,
    tokenProgram: TOKEN_PROGRAM_ADDRESS,
  });
  const [{ value: info }, { value: held }, signatures] = await Promise.all([
    // Only the owner and the data's size are needed, so the reply leaves out
    // the data.
    rpc
      .getAccountInfo(recipient, {
        encoding: 'base64',
        dataSlice: { offset: 0, length: 0 },
      })
      .send(),
    // Not getAccountInfo on `tokenAccount`: a fake RPC can't tell whose
    // account an address is, but it can list an owner's accounts.
    rpc
      .getTokenAccountsByOwner(recipient, { mint }, { encoding: 'jsonParsed' })
      .send(),
    rpc.getSignaturesForAddress(recipient, { limit: 1 }).send(),
  ]);
  return {
    tokenAccount,
    // A wallet is an account of the System program that stores no data. A
    // nonce account is the System program's too, but stores data.
    isWallet:
      info === null ||
      (info.owner === SYSTEM_PROGRAM_ADDRESS && info.space === 0n),
    hasTokenAccount: held.some(({ pubkey }) => pubkey === tokenAccount),
    // The RPC returns no account for an address that holds no SOL.
    isUnused: info === null && signatures.length === 0,
  };
}

/**
 * Returns the minimum balance, in lamports, that a wallet account must keep
 * unless it is emptied completely. A send that would leave less fails. The
 * network lowers this value over time, so it comes from the RPC instead of
 * being hardcoded.
 * @throws when the request fails or the RPC replies with an error
 */
export async function getRentExemptMinimum(rpcUrl: string): Promise<Lamports> {
  // A wallet account stores no data, so its size is 0.
  return createSolanaRpc(rpcUrl).getMinimumBalanceForRentExemption(0n).send();
}

/**
 * Returns what a new token account costs, in lamports: the minimum balance a
 * token account must hold, which its creator pays. A token send pays it when
 * the recipient has no token account for the mint yet. Like
 * `getRentExemptMinimum`, it comes from the RPC: devnet charges less than
 * mainnet.
 * @throws when the request fails or the RPC replies with an error
 */
export async function getTokenAccountRent(rpcUrl: string): Promise<Lamports> {
  return createSolanaRpc(rpcUrl)
    .getMinimumBalanceForRentExemption(TOKEN_ACCOUNT_SIZE)
    .send();
}
