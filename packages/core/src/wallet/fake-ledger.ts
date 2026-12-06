/**
 * The fake Solana RPC's chain, one per network: each account's balance,
 * transactions and tokens, and the transfers sent to it. On every network,
 * every account starts with 1.5 SOL, three sample transactions and two sample
 * tokens, so any wallet that connects shows some. `resetBalances`,
 * `resetTransactions` and `resetTokens` give an account other ones.
 * A SOL transfer sent to it moves the SOL, charges the fee and lists the
 * transaction for both accounts. Like a real network, it refuses a transfer
 * the sender can't pay for, one that leaves an account with less than the
 * minimum it must keep, and a transaction sent twice. `./mocks.ts`
 * answers the RPC from it.
 */

import {
  decompileTransactionMessage,
  getBase58Decoder,
  getBase64Encoder,
  getCompiledTransactionMessageDecoder,
  getPublicKeyFromAddress,
  getTransactionDecoder,
  verifySignature,
} from '@solana/kit';
import {
  parseTransferSolInstruction,
  SYSTEM_PROGRAM_ADDRESS,
  TRANSFER_SOL_DISCRIMINATOR,
} from '@solana-program/system';
import type { SolanaNetwork } from './networks';
import { FEE_PER_SIGNATURE, rentAllows } from './sol-transfer';

const SAMPLE_LAMPORTS = 1_500_000_000n;

/** The RPC context of every reply: the fake chain never leaves slot 1. */
export const CONTEXT = { slot: 1 } as const;

/** A transaction the fake RPC lists for an account, newest first. */
export type FakeTransaction = Readonly<{
  signature: string;
  /** Seconds since 1970, or null for a transaction with no block time. */
  blockTime: number | null;
  failed?: boolean;
}>;

// A valid signature: 64 bytes, all `byte`, in base58.
function sampleSignature(byte: number): string {
  return getBase58Decoder().decode(new Uint8Array(64).fill(byte));
}

const SAMPLE_TRANSACTIONS: readonly FakeTransaction[] = [
  { signature: sampleSignature(1), blockTime: Date.UTC(2026, 11, 3, 9) / 1000 },
  {
    signature: sampleSignature(2),
    blockTime: Date.UTC(2026, 11, 2, 15, 30) / 1000,
    failed: true,
  },
  { signature: sampleSignature(3), blockTime: Date.UTC(2026, 11, 1, 8) / 1000 },
];

type Transactions = Readonly<Record<string, readonly FakeTransaction[]>>;

let transactions: Transactions = {};
let networkTransactions: Readonly<
  Partial<Record<SolanaNetwork, Transactions>>
> = {};

type Balances = Readonly<Record<string, bigint>>;

let balances: Balances = {};
let networkBalances: Readonly<Partial<Record<SolanaNetwork, Balances>>> = {};

// What the transfers sent since the last reset changed, per network: each
// account's change in lamports, and its transactions, newest first.
let sentLamports: Partial<Record<SolanaNetwork, Record<string, bigint>>> = {};
let sentTransactions: Partial<
  Record<SolanaNetwork, Record<string, FakeTransaction[]>>
> = {};

/**
 * Gives each address in `accounts` its balance in lamports on every network,
 * and each address in `byNetwork[network]` its balance on that network only,
 * which wins. Every other address holds 1.5 SOL. Tests call it before each
 * test.
 * @example resetBalances({ [address]: 2n }, { testnet: { [address]: 5n } })
 */
export function resetBalances(
  accounts: Balances = {},
  byNetwork: Readonly<Partial<Record<SolanaNetwork, Balances>>> = {},
): void {
  balances = accounts;
  networkBalances = byNetwork;
  sentLamports = {};
}

/**
 * Gives each address in `accounts` its transactions on every network, and
 * each address in `byNetwork[network]` its transactions on that network only,
 * which wins. Every other address has three sample transactions. Tests call it
 * before each test.
 * @example resetTransactions({}, { testnet: { [address]: [] } })
 */
export function resetTransactions(
  accounts: Transactions = {},
  byNetwork: Readonly<Partial<Record<SolanaNetwork, Transactions>>> = {},
): void {
  transactions = accounts;
  networkTransactions = byNetwork;
  sentTransactions = {};
}

/** `account`'s transactions on `network`, newest first. */
export function transactionsOf(
  network: SolanaNetwork,
  account: string,
): readonly FakeTransaction[] {
  return [
    ...(sentTransactions[network]?.[account] ?? []),
    ...(networkTransactions[network]?.[account] ??
      transactions[account] ??
      SAMPLE_TRANSACTIONS),
  ];
}

/**
 * Describes one token that an account holds in the fake chain. For example,
 * 12.5 devnet USDC is:
 *
 * ```ts
 * {
 *   mint: '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU',
 *   amount: 12_500_000n, // in the token's smallest unit
 *   decimals: 6,         // 12_500_000 / 10^6 = 12.5
 * }
 * ```
 */
export type FakeToken = Readonly<{
  mint: string;
  amount: bigint;
  decimals: number;
}>;

// This is Circle's USDC on devnet, the token that testers get from Circle's
// faucet.
const DEVNET_USDC_MINT = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';

// The second sample token has 9 decimals instead of USDC's 6, so a page that
// formats every amount with the same decimals shows a wrong amount for one of
// them: 0.25 here, not 250.
const SAMPLE_TOKENS: readonly FakeToken[] = [
  { mint: DEVNET_USDC_MINT, amount: 12_500_000n, decimals: 6 },
  {
    mint: getBase58Decoder().decode(new Uint8Array(32).fill(7)),
    amount: 250_000_000n,
    decimals: 9,
  },
];

type Tokens = Readonly<Record<string, readonly FakeToken[]>>;

let tokens: Tokens = {};
let networkTokens: Readonly<Partial<Record<SolanaNetwork, Tokens>>> = {};

/**
 * Sets the tokens that the fake chain lists for each account. An address in
 * `accounts` gets its tokens on every network. An address in
 * `byNetwork[network]` gets its tokens on that network only, and those win.
 * Every other address keeps the two sample tokens. Tests call it before each
 * test.
 * @example
 * // The account holds no tokens on any network.
 * resetTokens({ [address]: [] });
 * // The account holds 3 USDC on testnet, and the sample tokens elsewhere.
 * resetTokens({}, {
 *   testnet: {
 *     [address]: [{ mint: usdcMint, amount: 3_000_000n, decimals: 6 }],
 *   },
 * });
 */
export function resetTokens(
  accounts: Tokens = {},
  byNetwork: Readonly<Partial<Record<SolanaNetwork, Tokens>>> = {},
): void {
  tokens = accounts;
  networkTokens = byNetwork;
}

/** Returns the tokens that `account` holds on `network`. */
export function tokensOf(
  network: SolanaNetwork,
  account: string,
): readonly FakeToken[] {
  return networkTokens[network]?.[account] ?? tokens[account] ?? SAMPLE_TOKENS;
}

/** `account`'s balance on `network`, in lamports. */
export function balanceOf(network: SolanaNetwork, account: string): bigint {
  return (
    (networkBalances[network]?.[account] ??
      balances[account] ??
      SAMPLE_LAMPORTS) + (sentLamports[network]?.[account] ?? 0n)
  );
}

/** Whether a transaction with `signature` was sent on `network`. */
export function isSent(network: SolanaNetwork, signature: string): boolean {
  return Object.values(sentTransactions[network] ?? {}).some((listed) =>
    listed.some((transaction) => transaction.signature === signature),
  );
}

/** The fee, in lamports, of the compiled message in `messageBytes`. */
export function feeOf(messageBytes: Uint8Array): bigint {
  const { header } =
    getCompiledTransactionMessageDecoder().decode(messageBytes);
  return FEE_PER_SIGNATURE * BigInt(header.numSignerAccounts);
}

/**
 * The minimum balance, in lamports, that an account must keep in the fake
 * unless it is empty. A real network's value changes over time; this is the
 * value it had for years.
 */
export const RENT_EXEMPT_MINIMUM = 890_880n;

/**
 * Why the fake refuses a transaction, in the words a real RPC uses:
 * - `InsufficientFundsForFee`: the fee payer can't pay the fee.
 * - `AlreadyProcessed`: the same transaction was sent before.
 * - `InstructionError`: the transfer at that position in the transaction
 *   needs more SOL than its sender has.
 * - `InsufficientFundsForRent`: the account at that position would be left
 *   with some SOL, but less than `RENT_EXEMPT_MINIMUM`.
 */
export type TransactionError =
  | 'InsufficientFundsForFee'
  | 'AlreadyProcessed'
  | { InstructionError: [number, { Custom: number }] }
  | { InsufficientFundsForRent: { account_index: number } };

// The system program's error code for a transfer the sender can't cover.
const RESULT_WITH_NEGATIVE_LAMPORTS = 1;

// Works out how much each account's balance would change if the transaction
// ran, or why a real network would refuse it. It doesn't change the fake chain.
function plan(
  network: SolanaNetwork,
  messageBytes: Uint8Array,
): { changes: Record<string, bigint> } | { error: TransactionError } {
  const compiled = getCompiledTransactionMessageDecoder().decode(messageBytes);
  const feePayer = compiled.staticAccounts[0];
  const fee = feeOf(messageBytes);
  if (!feePayer || balanceOf(network, feePayer) < fee)
    return { error: 'InsufficientFundsForFee' };

  const changes: Record<string, bigint> = { [feePayer]: -fee };
  const instructions = decompileTransactionMessage(compiled).instructions;
  for (const [index, instruction] of instructions.entries()) {
    if (
      instruction.programAddress !== SYSTEM_PROGRAM_ADDRESS ||
      instruction.data?.[0] !== TRANSFER_SOL_DISCRIMINATOR ||
      instruction.accounts?.length !== 2
    )
      continue;
    const { accounts, data } = parseTransferSolInstruction({
      ...instruction,
      accounts: instruction.accounts,
      data: instruction.data,
    });
    const source = accounts.source.address;
    const destination = accounts.destination.address;
    const sourceChange = changes[source] ?? 0n;
    if (balanceOf(network, source) + sourceChange < data.amount)
      return {
        error: {
          InstructionError: [index, { Custom: RESULT_WITH_NEGATIVE_LAMPORTS }],
        },
      };
    changes[source] = sourceChange - data.amount;
    changes[destination] = (changes[destination] ?? 0n) + data.amount;
  }

  for (const [account, change] of Object.entries(changes)) {
    const before = balanceOf(network, account);
    if (!rentAllows(before, before + change, RENT_EXEMPT_MINIMUM))
      return {
        error: {
          InsufficientFundsForRent: {
            account_index: compiled.staticAccounts.findIndex(
              (listed) => listed === account,
            ),
          },
        },
      };
  }
  return { changes };
}

/**
 * Checks whether a real network would accept the base64 `wireTransaction` on
 * `network`. Returns the reason it would be refused, or null. Like a real
 * simulation, it doesn't check signatures and changes nothing.
 */
export function simulateTransaction(
  network: SolanaNetwork,
  wireTransaction: string,
): TransactionError | null {
  const { messageBytes } = getTransactionDecoder().decode(
    getBase64Encoder().encode(wireTransaction),
  );
  const result = plan(network, new Uint8Array(messageBytes));
  return 'error' in result ? result.error : null;
}

type SendResult =
  | { signature: string }
  | { error: 'signature' }
  | { error: TransactionError };

/**
 * Applies the base64 `wireTransaction` on `network`. It checks the fee
 * payer's signature and refuses what a real network refuses (see
 * `TransactionError`). Otherwise it charges the fee, moves the SOL of each
 * system transfer, and lists the transaction for every account involved.
 * It ignores other instructions.
 */
export async function applyTransaction(
  network: SolanaNetwork,
  wireTransaction: string,
): Promise<SendResult> {
  const { messageBytes, signatures } = getTransactionDecoder().decode(
    getBase64Encoder().encode(wireTransaction),
  );
  const feePayer =
    getCompiledTransactionMessageDecoder().decode(messageBytes)
      .staticAccounts[0];
  const signatureBytes = feePayer && signatures[feePayer];
  if (
    !feePayer ||
    !signatureBytes ||
    !(await verifySignature(
      await getPublicKeyFromAddress(feePayer),
      signatureBytes,
      new Uint8Array(messageBytes),
    ))
  ) {
    return { error: 'signature' };
  }

  // No await from here on, so two sends at once can't both pass the balance
  // check before either is applied.
  const signature = getBase58Decoder().decode(signatureBytes);
  if (isSent(network, signature)) return { error: 'AlreadyProcessed' };
  const result = plan(network, new Uint8Array(messageBytes));
  if ('error' in result) return result;

  const sent: FakeTransaction = {
    signature,
    blockTime: Math.floor(Date.now() / 1000),
  };
  const networkLamports = (sentLamports[network] ??= {});
  const networkSent = (sentTransactions[network] ??= {});
  for (const [account, lamports] of Object.entries(result.changes)) {
    networkLamports[account] = (networkLamports[account] ?? 0n) + lamports;
    networkSent[account] = [sent, ...(networkSent[account] ?? [])];
  }
  return { signature };
}
