/**
 * The fake RPC's methods that read an account from the fake chain in
 * `./fake-ledger.ts`: its balance, transactions, tokens and owner.
 */

import { address, isAddress } from '@solana/kit';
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
  tokensOf,
  transactionsOf,
  type FakeToken,
} from './fake-ledger';
import { rpcMethod, type RpcMethods } from './json-rpc';

const addressSchema = z.string().refine(isAddress);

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

  // Params: the address, then an optional config whose `limit` the fake
  // applies; it ignores the rest, such as `before`.
  getSignaturesForAddress: rpcMethod(
    z.tuple([
      addressSchema,
      z.looseObject({ limit: z.int().min(1).max(1000).optional() }).optional(),
    ]),
    (network, [account, config]) =>
      transactionsOf(network, account)
        .slice(0, config?.limit ?? 1000)
        .map(({ signature, blockTime, failed }) => ({
          signature,
          slot: 1,
          // The error a failed program instruction gives.
          err: failed ? { InstructionError: [0, { Custom: 1 }] } : null,
          memo: null,
          blockTime,
          confirmationStatus: 'finalized',
        })),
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
