/**
 * The Solana RPC calls a send needs before it signs: the fee, the recipient
 * check and the minimum balances, one function each, the network's
 * connection first.
 *
 * Each function logs its start and end as `debug` to the `core:transfer:api`
 * logger (`pricing SOL transfer`, `priced SOL transfer`), and every failed
 * RPC request as `error` before throwing it, as `../account/api.ts` does.
 */

import { getLogger } from '@repo/commons';
import {
  appendTransactionMessageInstructionPlan,
  compileTransactionMessage,
  createNoopSigner,
  createTransactionMessage,
  getBase64Decoder,
  getCompiledTransactionMessageEncoder,
  lamports,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  type Address,
  type InstructionPlan,
  type Lamports,
  type PendingRpcRequest,
  type TransactionMessageBytesBase64,
} from '@solana/kit';
import { SYSTEM_PROGRAM_ADDRESS } from '@solana-program/system';
import {
  findAssociatedTokenPda,
  TOKEN_PROGRAM_ADDRESS,
} from '@solana-program/token';
import type { TokenHolding } from '../account/token-holding';
import type { SolanaConnection } from '../solana/connection';
import { TOKEN_ACCOUNT_SIZE } from '../solana/rules';
import { sendRpc } from '../solana/rpc';
import { solTransferInstructionPlan, type SolRecipient } from './sol-transfer';
import {
  tokenTransferInstructionPlan,
  type TokenRecipient,
  type TokenTransfer,
} from './token-transfer';

const log = getLogger('core:transfer:api');

const send = <T>(label: string, request: PendingRpcRequest<T>) =>
  sendRpc(log, label, request);

/**
 * The network fee, in lamports, for sending `amount` lamports from `from` to
 * `to` in one transaction, as the RPC prices it now. Signing adds nothing to
 * it, so it needs no wallet.
 * @throws when the request fails, the RPC replies with an error or has no
 *   price for the message
 */
export async function getSolTransferFee(
  connection: SolanaConnection,
  from: Address,
  to: Address,
  amount: Lamports,
): Promise<Lamports> {
  log.debug('pricing SOL transfer');
  const fee = await getMessageFee(
    connection,
    from,
    solTransferInstructionPlan(createNoopSigner(from), {
      destination: to,
      amount,
    }),
  );
  log.debug('priced SOL transfer');
  return fee;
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
  connection: SolanaConnection,
  from: Address,
  holding: TokenHolding,
  transfer: TokenTransfer,
): Promise<Lamports> {
  log.debug('pricing token transfer');
  const plan = await tokenTransferInstructionPlan(
    createNoopSigner(from),
    holding,
    transfer,
  );
  const fee = await getMessageFee(connection, from, plan);
  log.debug('priced token transfer');
  return fee;
}

// Asks the RPC for the fee of one transaction that `feePayer` pays for and
// that runs the instructions in `plan`.
async function getMessageFee(
  { rpc }: SolanaConnection,
  feePayer: Address,
  plan: InstructionPlan,
): Promise<Lamports> {
  const { value: latestBlockhash } = await send(
    'getLatestBlockhash',
    rpc.getLatestBlockhash(),
  );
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
  const { value: fee } = await send(
    'getFeeForMessage',
    rpc.getFeeForMessage(
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the base64 of compiled message bytes is what the type names
      getBase64Decoder().decode(bytes) as TransactionMessageBytesBase64,
    ),
  );
  // Null when the blockhash expired between the two calls.
  if (fee === null) {
    log.error('getFeeForMessage returned no fee');
    throw new Error('The RPC could not price the transfer.');
  }
  return fee;
}

// Asks the RPC what the account at `recipient` is, and, only when it has none,
// whether the address was ever in a transaction.
async function checkRecipient(
  { rpc }: SolanaConnection,
  recipient: Address,
): Promise<SolRecipient> {
  // Only the owner, balance and data size are needed, so the reply leaves out
  // the data.
  const { value: info } = await send(
    'getAccountInfo',
    rpc.getAccountInfo(recipient, {
      encoding: 'base64',
      dataSlice: { offset: 0, length: 0 },
    }),
  );
  // The RPC returns no account for an address that holds no SOL.
  if (info === null) {
    const signatures = await send(
      'getSignaturesForAddress',
      rpc.getSignaturesForAddress(recipient, { limit: 1 }),
    );
    return {
      balance: lamports(0n),
      isWallet: true,
      isUnused: signatures.length === 0,
    };
  }
  return {
    balance: info.lamports,
    // A wallet is an account of the System program that stores no data. A
    // nonce account is the System program's too, but stores data.
    isWallet: info.owner === SYSTEM_PROGRAM_ADDRESS && info.space === 0n,
    isUnused: false,
  };
}

/**
 * Checks the address `recipient` before a SOL send. For a wallet that was
 * never used, it returns
 * `{ balance: 0n, isWallet: true, isUnused: true }`.
 * @throws when a request fails or the RPC replies with an error
 */
export async function getSolRecipient(
  connection: SolanaConnection,
  recipient: Address,
): Promise<SolRecipient> {
  log.debug('checking SOL recipient');
  const checked = await checkRecipient(connection, recipient);
  log.debug('checked SOL recipient');
  return checked;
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
  connection: SolanaConnection,
  recipient: Address,
  mint: Address,
): Promise<TokenRecipient> {
  log.debug('checking token recipient');
  const [tokenAccount] = await findAssociatedTokenPda({
    owner: recipient,
    mint,
    tokenProgram: TOKEN_PROGRAM_ADDRESS,
  });
  const [{ isWallet, isUnused }, { value: held }] = await Promise.all([
    checkRecipient(connection, recipient),
    // Not getAccountInfo on `tokenAccount`: a fake RPC can't tell whose
    // account an address is, but it can list an owner's accounts.
    send(
      'getTokenAccountsByOwner',
      connection.rpc.getTokenAccountsByOwner(
        recipient,
        { mint },
        { encoding: 'jsonParsed' },
      ),
    ),
  ]);
  log.debug('checked token recipient');
  return {
    tokenAccount,
    isWallet,
    hasTokenAccount: held.some(({ pubkey }) => pubkey === tokenAccount),
    isUnused,
  };
}

/**
 * Returns the minimum balance, in lamports, that a wallet account must keep
 * unless it is emptied completely. A send that would leave less fails. The
 * network lowers this value over time, so it comes from the RPC instead of
 * being hardcoded.
 * @throws when the request fails or the RPC replies with an error
 */
export async function getRentExemptMinimum(
  connection: SolanaConnection,
): Promise<Lamports> {
  log.debug('loading rent-exempt minimum');
  // A wallet account stores no data, so its size is 0.
  const minimum = await send(
    'getMinimumBalanceForRentExemption (wallet)',
    connection.rpc.getMinimumBalanceForRentExemption(0n),
  );
  log.debug('loaded rent-exempt minimum');
  return minimum;
}

/**
 * Returns what a new token account costs, in lamports: the minimum balance a
 * token account must hold, which its creator pays. A token send pays it when
 * the recipient has no token account for the mint yet. Like
 * `getRentExemptMinimum`, it comes from the RPC: devnet charges less than
 * mainnet.
 * @throws when the request fails or the RPC replies with an error
 */
export async function getTokenAccountRent(
  connection: SolanaConnection,
): Promise<Lamports> {
  log.debug('loading token account rent');
  const rent = await send(
    'getMinimumBalanceForRentExemption (token account)',
    connection.rpc.getMinimumBalanceForRentExemption(TOKEN_ACCOUNT_SIZE),
  );
  log.debug('loaded token account rent');
  return rent;
}
