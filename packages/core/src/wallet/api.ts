/**
 * Solana RPC calls, one function each, RPC URL first. A relative URL such as
 * `/api` works only in the browser.
 * Why `@solana/kit`:
 * docs/decisions/0004-wallets-connect-through-kit-plugin-wallet.md
 */

import {
  address,
  appendTransactionMessageInstructionPlan,
  compileTransactionMessage,
  createNoopSigner,
  createSolanaRpc,
  createTransactionMessage,
  getBase64Decoder,
  getCompiledTransactionMessageEncoder,
  pipe,
  sequentialInstructionPlan,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  type Address,
  type InstructionPlan,
  type Lamports,
  type TransactionMessageBytesBase64,
} from '@solana/kit';
import {
  getTransferSolInstruction,
  SYSTEM_PROGRAM_ADDRESS,
} from '@solana-program/system';
import {
  findAssociatedTokenPda,
  TOKEN_PROGRAM_ADDRESS,
} from '@solana-program/token';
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

/**
 * Returns the tokens of the Token program, the program that keeps track of
 * SPL tokens such as USDC, that the account at `accountAddress` holds, one
 * row per token. Each row is Kit's reply, unchanged. The page needs only the
 * token's mint and its amount, which sit deep inside the row:
 *
 * ```ts
 * {
 *   pubkey: 'Bp3k…',  // the account that holds this token for its owner
 *   account: {
 *     data: {
 *       parsed: {
 *         info: {
 *           // devnet USDC
 *           mint: '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU',
 *           tokenAmount: {
 *             amount: '12500000',     // in the token's smallest unit
 *             decimals: 6,            // 12500000 / 10^6 = 12.5
 *             uiAmountString: '12.5', // in whole tokens; show this one
 *           },
 *         },
 *       },
 *     },
 *   },
 * }
 * ```
 *
 * When the account has emptied a token, its row stays, with `amount: '0'`.
 * When the chain has never seen the account, the function returns `[]`.
 * Token-2022, the newer token program, has a different address, so its tokens
 * are not returned.
 * @throws when `accountAddress` is not a Solana address, the request fails or
 *   the RPC replies with an error
 */
export async function getTokenAccounts(rpcUrl: string, accountAddress: string) {
  const { value } = await createSolanaRpc(rpcUrl)
    .getTokenAccountsByOwner(
      address(accountAddress),
      { programId: TOKEN_PROGRAM_ADDRESS },
      { encoding: 'jsonParsed' },
    )
    .send();
  return value;
}

/**
 * The network fee, in lamports, for sending `amount` lamports from `from` to
 * `to` in one transaction, as the RPC prices it now. Signing adds nothing to
 * it, so it needs no wallet.
 * @throws when an address is not a Solana address, the request fails, the RPC
 *   replies with an error or has no price for the message
 */
export async function getSolTransferFee(
  rpcUrl: string,
  from: string,
  to: string,
  amount: Lamports,
): Promise<Lamports> {
  return getMessageFee(
    rpcUrl,
    address(from),
    sequentialInstructionPlan([
      getTransferSolInstruction({
        source: createNoopSigner(address(from)),
        destination: address(to),
        amount,
      }),
    ]),
  );
}

/**
 * The network fee, in lamports, for sending `transfer` of `holding`'s token
 * from `from`, as the RPC prices it now. Like `getSolTransferFee`, it needs no
 * wallet. It leaves out the rent of a token account the send creates; see
 * `getTokenAccountRent`.
 * @throws when an address is not a Solana address, the request fails, the RPC
 *   replies with an error or has no price for the message
 */
export async function getTokenTransferFee(
  rpcUrl: string,
  from: string,
  holding: TokenHolding,
  transfer: TokenTransfer,
): Promise<Lamports> {
  const plan = await tokenTransferInstructionPlan(
    createNoopSigner(address(from)),
    holding,
    transfer,
  );
  return getMessageFee(rpcUrl, address(from), plan);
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
 * @throws when an address is not a Solana address, a request fails or the RPC
 *   replies with an error
 */
export async function getTokenRecipient(
  rpcUrl: string,
  recipient: string,
  mint: string,
): Promise<TokenRecipient> {
  const rpc = createSolanaRpc(rpcUrl);
  const owner = address(recipient);
  const [tokenAccount] = await findAssociatedTokenPda({
    owner,
    mint: address(mint),
    tokenProgram: TOKEN_PROGRAM_ADDRESS,
  });
  const [{ value: info }, { value: held }, signatures] = await Promise.all([
    // Only the owner and the data's size are needed, so the reply leaves out
    // the data.
    rpc
      .getAccountInfo(owner, {
        encoding: 'base64',
        dataSlice: { offset: 0, length: 0 },
      })
      .send(),
    // Not getAccountInfo on `tokenAccount`: a fake RPC can't tell whose
    // account an address is, but it can list an owner's accounts.
    rpc
      .getTokenAccountsByOwner(
        owner,
        { mint: address(mint) },
        { encoding: 'jsonParsed' },
      )
      .send(),
    rpc.getSignaturesForAddress(owner, { limit: 1 }).send(),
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
