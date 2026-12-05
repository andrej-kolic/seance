/**
 * Solana RPC calls, one function each, RPC URL first. A relative URL such as
 * `/api` works only in the browser.
 * Why `@solana/kit`:
 * docs/decisions/0004-wallets-connect-through-kit-plugin-wallet.md
 */

import {
  address,
  appendTransactionMessageInstruction,
  compileTransactionMessage,
  createNoopSigner,
  createSolanaRpc,
  createTransactionMessage,
  getBase64Decoder,
  getCompiledTransactionMessageEncoder,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  type Lamports,
  type TransactionMessageBytesBase64,
} from '@solana/kit';
import { getTransferSolInstruction } from '@solana-program/system';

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

/**
 * The network fee, in lamports, for sending `amount` lamports from `from` to
 * `to` in one transaction, as the RPC prices it now. Signing adds nothing to
 * it, so it needs no wallet.
 * @throws when an address is not a Solana address, the request fails, the RPC
 *   replies with an error or has no price for the message
 */
export async function getTransferFee(
  rpcUrl: string,
  from: string,
  to: string,
  amount: Lamports,
): Promise<Lamports> {
  const rpc = createSolanaRpc(rpcUrl);
  const { value: latestBlockhash } = await rpc.getLatestBlockhash().send();
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (draft) => setTransactionMessageFeePayer(address(from), draft),
    (draft) =>
      setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, draft),
    (draft) =>
      appendTransactionMessageInstruction(
        getTransferSolInstruction({
          source: createNoopSigner(address(from)),
          destination: address(to),
          amount,
        }),
        draft,
      ),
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
