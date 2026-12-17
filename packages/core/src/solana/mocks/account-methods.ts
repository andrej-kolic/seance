/**
 * The fake RPC's methods that read an account from the fake chain in
 * `./fake-ledger.ts`: its balance, transactions, tokens and owner, and what
 * one transaction changed.
 */

import { address, isAddress, isSignature } from '@solana/kit';
import * as z from 'zod';
import { SYSTEM_PROGRAM_ADDRESS } from '@solana-program/system';
import {
  findAssociatedTokenPda,
  TOKEN_PROGRAM_ADDRESS,
} from '@solana-program/token';
import type { SolanaNetwork } from '../networks';
import { TOKEN_ACCOUNT_SIZE } from '../rules';
import {
  balanceOf,
  CONTEXT,
  rememberTokenAccount,
  TOKEN_ACCOUNT_RENT,
  tokenAccountAt,
  tokenAccountOwner,
  tokensOf,
  transactionAt,
  transactionsOf,
  type FakeToken,
  type TransactionRecord,
} from './fake-ledger';
import { rpcMethod, type RpcMethods } from './json-rpc';

const addressSchema = z.string().refine(isAddress);
const signatureSchema = z.string().refine(isSignature);

/**
 * Returns the address where a wallet keeps the token `mint` for `owner`, which
 * the fake lists as the token's account. A test that needs a token account's
 * address, such as to paste it as a recipient, gets it here.
 */
export async function tokenAccountAddress(
  owner: string,
  mint: string,
): Promise<string> {
  const [pubkey] = await findAssociatedTokenPda({
    owner: address(owner),
    mint: address(mint),
    tokenProgram: TOKEN_PROGRAM_ADDRESS,
  });
  return pubkey;
}

// Writes `amount` in whole tokens, the way a real RPC writes it. It drops
// trailing zeros: (12_500_000n, 6) gives '12.5', and (7n, 0) gives '7'.
function uiAmountString(amount: bigint, decimals: number): string {
  // Drops the zeros as digits of the number, not with a regular expression
  // such as /0+$/, which runs slowly on a long run of zeros.
  let units = amount;
  let places = decimals;
  while (places > 0 && units % 10n === 0n) {
    units /= 10n;
    places -= 1;
  }
  const digits = units.toString().padStart(places + 1, '0');
  const whole = digits.slice(0, digits.length - places);
  const fraction = digits.slice(digits.length - places);
  return fraction === '' ? whole : `${whole}.${fraction}`;
}

// Builds the row that a real RPC returns for one token of `owner`, such as
// { pubkey, account: { data: { parsed: { info: { mint, tokenAmount } } } } },
// and remembers its `pubkey` as a token account, for getAccountInfo.
async function tokenAccountRow(owner: string, token: FakeToken) {
  const pubkey = await tokenAccountAddress(owner, token.mint);
  rememberTokenAccount(pubkey, owner, token.mint);
  return {
    pubkey,
    account: {
      data: {
        parsed: {
          info: {
            isNative: false,
            mint: token.mint,
            owner,
            state: 'initialized',
            tokenAmount: {
              amount: token.amount.toString(),
              decimals: token.decimals,
              uiAmount: Number(token.amount) / 10 ** token.decimals,
              uiAmountString: uiAmountString(token.amount, token.decimals),
            },
          },
          type: 'account',
        },
        program: 'spl-token',
        space: Number(TOKEN_ACCOUNT_SIZE),
      },
      executable: false,
      lamports: Number(TOKEN_ACCOUNT_RENT),
      owner: TOKEN_PROGRAM_ADDRESS,
      rentEpoch: 0,
      space: Number(TOKEN_ACCOUNT_SIZE),
    },
  };
}

// Builds getAccountInfo's reply, without the data, for the account at
// `accountAddress`: a token account the fake listed or created, a wallet that
// holds SOL, or null for an account with neither.
function accountInfo(network: SolanaNetwork, accountAddress: string) {
  const base = { data: ['', 'base64'], executable: false, rentEpoch: 0 };
  if (tokenAccountAt(network, accountAddress))
    return {
      ...base,
      lamports: Number(TOKEN_ACCOUNT_RENT),
      owner: TOKEN_PROGRAM_ADDRESS,
      space: Number(TOKEN_ACCOUNT_SIZE),
    };
  const lamports = balanceOf(network, accountAddress);
  return lamports === 0n
    ? null
    : {
        ...base,
        lamports: Number(lamports),
        owner: SYSTEM_PROGRAM_ADDRESS,
        space: 0,
      };
}

// The transactions that `getSignaturesForAddress` lists for `account`,
// newest first: for a token account, its owner's that changed its token; for
// any other account, those it is in, without the tokens it only received.
function signaturesOf(
  network: SolanaNetwork,
  account: string,
): readonly TransactionRecord[] {
  const tokenAccount = tokenAccountOwner(account);
  if (tokenAccount)
    return transactionsOf(network, tokenAccount.owner).filter(
      ({ tokens }) => tokens[tokenAccount.owner]?.[tokenAccount.mint],
    );
  return transactionsOf(network, account).filter(
    ({ feePayer, lamports }) => feePayer === account || account in lamports,
  );
}

// A balance before and after a change, which never goes below 0: -5n gives
// [5n, 0n], and 5n gives [0n, 5n].
function beforeAndAfter(change: bigint): readonly [bigint, bigint] {
  const before = change < 0n ? -change : 0n;
  return [before, before + change];
}

// The token balance row of the token account at `accountIndex`, as
// `preTokenBalances` and `postTokenBalances` list it.
function tokenBalance(
  accountIndex: number,
  owner: string,
  mint: string,
  amount: bigint,
  decimals: number,
) {
  return {
    accountIndex,
    mint,
    owner,
    programId: TOKEN_PROGRAM_ADDRESS,
    uiTokenAmount: {
      amount: amount.toString(),
      decimals,
      uiAmount: Number(amount) / 10 ** decimals,
      uiAmountString: uiAmountString(amount, decimals),
    },
  };
}

// Builds the reply a real RPC gives to `getTransaction` with the `jsonParsed`
// encoding for `record`: the wallets first, the fee payer first of all, then
// a token account per owner and token. It lists no instructions, which the
// page doesn't read.
async function parsedTransaction(record: TransactionRecord) {
  const wallets = [
    ...new Set([record.feePayer, ...Object.keys(record.lamports)]),
  ];
  const tokenRows = Object.entries(record.tokens).flatMap(([owner, byMint]) =>
    Object.entries(byMint).map(([mint, { change, decimals }]) => ({
      owner,
      mint,
      change,
      decimals,
    })),
  );
  const tokenAccountKeys = await Promise.all(
    tokenRows.map(({ owner, mint }) => tokenAccountAddress(owner, mint)),
  );
  const solBalances = wallets.map((wallet) =>
    beforeAndAfter(record.lamports[wallet] ?? 0n),
  );
  const tokenBalances = tokenRows.map(({ owner, mint, change, decimals }, at) =>
    beforeAndAfter(change).map((amount) =>
      tokenBalance(wallets.length + at, owner, mint, amount, decimals),
    ),
  );
  const err = record.failed ? { InstructionError: [0, { Custom: 1 }] } : null;
  return {
    slot: 1,
    blockTime: record.blockTime,
    version: 0,
    meta: {
      err,
      status: err ? { Err: err } : { Ok: null },
      fee: Number(record.fee),
      preBalances: solBalances.map(([before]) => Number(before)),
      postBalances: solBalances.map(([, after]) => Number(after)),
      preTokenBalances: tokenBalances.map(([before]) => before),
      postTokenBalances: tokenBalances.map(([, after]) => after),
      innerInstructions: [],
      logMessages: [],
      loadedAddresses: { writable: [], readonly: [] },
      rewards: [],
      computeUnitsConsumed: 150,
    },
    transaction: {
      signatures: [record.signature],
      message: {
        accountKeys: [...wallets, ...tokenAccountKeys].map((pubkey, at) => ({
          pubkey,
          signer: at === 0,
          writable: true,
          source: 'transaction',
        })),
        instructions: [],
        recentBlockhash: '11111111111111111111111111111111',
        addressTableLookups: [],
      },
    },
  };
}

/** The fake RPC's methods that read an account. */
export const ACCOUNT_METHODS = {
  // Params: the address, then an optional config.
  getBalance: rpcMethod(
    z.tuple([addressSchema]).rest(z.unknown()),
    (network, [account]) => ({
      context: CONTEXT,
      value: Number(balanceOf(network, account)),
    }),
  ),

  // Params: the address, then an optional config whose `limit` and `before`
  // the fake applies; it ignores the rest. Like a real RPC, a wallet's list
  // leaves out the tokens it received, which name its token account: those
  // are in the token account's list.
  getSignaturesForAddress: rpcMethod(
    z.tuple([
      addressSchema,
      z
        .looseObject({
          limit: z.int().min(1).max(1000).optional(),
          before: signatureSchema.optional(),
        })
        .optional(),
    ]),
    (network, [account, config]) => {
      const listed = signaturesOf(network, account);
      const start =
        config?.before === undefined
          ? 0
          : listed.findIndex(({ signature }) => signature === config.before) +
            1;
      return listed
        .slice(start, start + (config?.limit ?? 1000))
        .map(({ signature, blockTime, failed }) => ({
          signature,
          slot: 1,
          // The error a failed program instruction gives.
          err: failed ? { InstructionError: [0, { Custom: 1 }] } : null,
          memo: null,
          blockTime,
          confirmationStatus: 'finalized',
        }));
    },
  ),

  // Params: the signature, then a config. The fake answers only the
  // `jsonParsed` encoding with version 0, the one that the page asks for:
  // ['5VER…', { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 }]
  getTransaction: rpcMethod(
    z.tuple([
      signatureSchema,
      z.looseObject({
        encoding: z.literal('jsonParsed'),
        maxSupportedTransactionVersion: z.literal(0),
      }),
    ]),
    async (network, [signature]) => {
      const record = transactionAt(network, signature);
      return record ? parsedTransaction(record) : null;
    },
  ),

  // Params: the owner, then its tokens of one program or of one mint. The
  // fake answers only the `jsonParsed` encoding, the one that the page asks
  // for:
  // ['9WzD…', { programId: 'Tokenkeg…' }, { encoding: 'jsonParsed' }]
  // ['9WzD…', { mint: '4zMM…' }, { encoding: 'jsonParsed' }]
  getTokenAccountsByOwner: rpcMethod(
    z.tuple([
      addressSchema,
      z.union([
        z.object({ programId: addressSchema }),
        z.object({ mint: addressSchema }),
      ]),
      z.looseObject({ encoding: z.literal('jsonParsed') }),
    ]),
    async (network, [owner, filter]) => {
      // Every token in the fake chain is a Token program token, so a request
      // for another program's tokens, such as Token-2022, gets [].
      const held = tokensOf(network, owner).filter((token) =>
        'mint' in filter
          ? token.mint === filter.mint
          : filter.programId === TOKEN_PROGRAM_ADDRESS,
      );
      return {
        context: CONTEXT,
        value: await Promise.all(
          held.map((token) => tokenAccountRow(owner, token)),
        ),
      };
    },
  ),

  // Params: the address, then a config. The fake answers only the `base64`
  // encoding, with no data, the one that the page asks for:
  // ['9WzD…', { encoding: 'base64', dataSlice: { offset: 0, length: 0 } }]
  getAccountInfo: rpcMethod(
    z.tuple([
      addressSchema,
      z.looseObject({
        encoding: z.literal('base64'),
        dataSlice: z.object({ offset: z.literal(0), length: z.literal(0) }),
      }),
    ]),
    (network, [account]) => ({
      context: CONTEXT,
      value: accountInfo(network, account),
    }),
  ),
} satisfies RpcMethods;
