/**
 * The fake Solana RPC's chain, one per network: each account's balance,
 * transactions and tokens, and the transfers sent to it. On every network,
 * every account starts with 1.5 SOL, three sample transactions and two sample
 * tokens, so any wallet that connects shows some. `resetBalances`,
 * `resetTransactions` and `resetTokens` give an account other ones.
 * A transaction sent to it charges the fee, moves the SOL of each system
 * transfer and the tokens of each token transfer, creates the recipient's
 * token account when the send carries its creation, and lists the transaction
 * for every account involved. Like a real network, it refuses a transfer the
 * sender can't pay for, one that leaves an account with less than the minimum
 * it must keep, and a transaction sent twice. `./mocks.ts` answers the RPC
 * from it.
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
import {
  ASSOCIATED_TOKEN_PROGRAM_ADDRESS,
  CREATE_ASSOCIATED_TOKEN_IDEMPOTENT_DISCRIMINATOR,
  parseCreateAssociatedTokenIdempotentInstruction,
  parseTransferCheckedInstruction,
  TOKEN_PROGRAM_ADDRESS,
  TRANSFER_CHECKED_DISCRIMINATOR,
} from '@solana-program/token';
import type { SolanaNetwork } from '../networks';
import { FEE_PER_SIGNATURE, rentAllows, TOKEN_ACCOUNT_SIZE } from '../rules';

const SAMPLE_LAMPORTS = 1_500_000_000n;

/** The RPC context of every reply: the fake chain never leaves slot 1. */
export const CONTEXT = { slot: 1 } as const;

/** A transaction the fake RPC lists for an account, newest first. */
export interface FakeTransaction {
  readonly signature: string;
  /** Seconds since 1970, or null for a transaction with no block time. */
  readonly blockTime: number | null;
  readonly failed?: boolean;
}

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
export interface FakeToken {
  readonly mint: string;
  readonly amount: bigint;
  readonly decimals: number;
}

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

// How much of a token one owner's sends changed, in the token's smallest
// unit, such as { change: -250_000n, decimals: 6 } for 0.25 USDC sent.
interface TokenChange {
  change: bigint;
  decimals: number;
}

// The token changes of the sends since the last reset, per network, owner and
// mint: { devnet: { [owner]: { [mint]: TokenChange } } }.
let sentTokens: Partial<
  Record<SolanaNetwork, Record<string, Record<string, TokenChange>>>
> = {};

// The token accounts the fake has listed or created, by address. An address
// always belongs to the same owner and mint, so resets keep them.
const tokenAccounts = new Map<
  string,
  Readonly<{ owner: string; mint: string }>
>();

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
  sentTokens = {};
}

/**
 * Returns the tokens that `account` holds on `network`: the ones it was given,
 * then the ones sends gave it since the last reset.
 */
export function tokensOf(
  network: SolanaNetwork,
  account: string,
): readonly FakeToken[] {
  const given =
    networkTokens[network]?.[account] ?? tokens[account] ?? SAMPLE_TOKENS;
  const sent = sentTokens[network]?.[account] ?? {};
  const received = Object.entries(sent)
    .filter(([mint]) => !given.some((token) => token.mint === mint))
    .map(([mint, { change, decimals }]) => ({
      mint,
      amount: change,
      decimals,
    }));
  return [
    ...given.map((token) => ({
      ...token,
      amount: token.amount + (sent[token.mint]?.change ?? 0n),
    })),
    ...received,
  ];
}

/**
 * Records that the token account at `pubkey` holds `owner`'s token `mint`, so
 * `tokenAccountAt` finds it. `./mocks.ts` calls it for each token account it
 * lists.
 */
export function rememberTokenAccount(
  pubkey: string,
  owner: string,
  mint: string,
): void {
  tokenAccounts.set(pubkey, { owner, mint });
}

/**
 * Returns the owner and mint of the token account at `address` on `network`,
 * or undefined when the fake hasn't listed or created it, or its owner holds
 * no such token there.
 */
export function tokenAccountAt(network: SolanaNetwork, address: string) {
  const account = tokenAccounts.get(address);
  return account &&
    tokensOf(network, account.owner).some(({ mint }) => mint === account.mint)
    ? account
    : undefined;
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
 * The minimum balance, in lamports, that an account storing `size` bytes must
 * keep unless it is empty: 890_880n for a wallet, which stores none, and
 * 2_039_280n for a token account, which stores 165. A real network's value
 * changes over time; this is the formula it used for years.
 */
export function rentExemptMinimum(size: bigint): bigint {
  return (128n + size) * 6960n;
}

// The minimum balance, in lamports, that a wallet account must keep.
const RENT_EXEMPT_MINIMUM = rentExemptMinimum(0n);

/** What creating a token account costs its payer, in lamports. */
export const TOKEN_ACCOUNT_RENT = rentExemptMinimum(TOKEN_ACCOUNT_SIZE);

/**
 * Why the fake refuses a transaction, in the words a real RPC uses:
 * - `InsufficientFundsForFee`: the fee payer can't pay the fee.
 * - `AlreadyProcessed`: the same transaction was sent before.
 * - `InstructionError`: the instruction at that position in the transaction
 *   failed: with `Custom: 1`, its transfer or account creation needs more SOL
 *   or tokens than its sender has; with `InvalidAccountData`, a token
 *   transfer's source or destination account doesn't exist.
 * - `InsufficientFundsForRent`: the account at that position would be left
 *   with some SOL, but less than `RENT_EXEMPT_MINIMUM`.
 */
export type TransactionError =
  | 'InsufficientFundsForFee'
  | 'AlreadyProcessed'
  | { InstructionError: [number, { Custom: number } | 'InvalidAccountData'] }
  | { InsufficientFundsForRent: { account_index: number } };

// The error code that the system program gives for a transfer the sender
// can't cover, and the Token program for a token transfer it can't cover.
const INSUFFICIENT_FUNDS = 1;

// What a transaction would change if it ran:
// - `changes`: each account's change in lamports.
// - `tokenChanges`: each owner's change of each token, by mint.
// - `tokenAccounts`: the owner and mint of each token account that its
//   account creations name, by address, whether the account is new or not.
interface Plan {
  changes: Record<string, bigint>;
  tokenChanges: Record<string, Record<string, TokenChange>>;
  tokenAccounts: Record<string, Readonly<{ owner: string; mint: string }>>;
}

// Works out what the transaction would change if it ran, or why a real
// network would refuse it. It doesn't change the fake chain. It derives no
// addresses, which is async: `applyTransaction` must not wait between its
// check and its changes. See `moveTokens` for how it finds token accounts.
function plan(
  network: SolanaNetwork,
  messageBytes: Uint8Array,
): Plan | { error: TransactionError } {
  const compiled = getCompiledTransactionMessageDecoder().decode(messageBytes);
  const feePayer = compiled.staticAccounts[0];
  const fee = feeOf(messageBytes);
  if (!feePayer || balanceOf(network, feePayer) < fee)
    return { error: 'InsufficientFundsForFee' };

  const result: Plan = {
    changes: { [feePayer]: -fee },
    tokenChanges: {},
    tokenAccounts: {},
  };
  const { changes } = result;
  const instructions = decompileTransactionMessage(compiled).instructions;
  for (const [index, instruction] of instructions.entries()) {
    const { accounts, data } = instruction;
    if (!accounts || !data) continue;
    const parsable = { ...instruction, accounts, data };
    let failure: { Custom: number } | 'InvalidAccountData' | undefined;
    if (
      instruction.programAddress === SYSTEM_PROGRAM_ADDRESS &&
      data[0] === TRANSFER_SOL_DISCRIMINATOR &&
      accounts.length === 2
    ) {
      const parsed = parseTransferSolInstruction(parsable);
      failure = moveLamports(
        network,
        changes,
        parsed.accounts.source.address,
        parsed.accounts.destination.address,
        parsed.data.amount,
      );
    } else if (
      instruction.programAddress === ASSOCIATED_TOKEN_PROGRAM_ADDRESS &&
      data[0] === CREATE_ASSOCIATED_TOKEN_IDEMPOTENT_DISCRIMINATOR &&
      accounts.length === 6
    ) {
      failure = createTokenAccount(network, result, parsable);
    } else if (
      instruction.programAddress === TOKEN_PROGRAM_ADDRESS &&
      data[0] === TRANSFER_CHECKED_DISCRIMINATOR &&
      accounts.length >= 4
    ) {
      failure = moveTokens(network, result, parsable);
    }
    if (failure !== undefined)
      return { error: { InstructionError: [index, failure] } };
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
  return result;
}

// Moves `amount` lamports from `source` to `destination` in `changes`. Returns
// the error when `source` can't cover it.
function moveLamports(
  network: SolanaNetwork,
  changes: Record<string, bigint>,
  source: string,
  destination: string,
  amount: bigint,
): { Custom: number } | undefined {
  const sourceChange = changes[source] ?? 0n;
  if (balanceOf(network, source) + sourceChange < amount)
    return { Custom: INSUFFICIENT_FUNDS };
  changes[source] = sourceChange - amount;
  changes[destination] = (changes[destination] ?? 0n) + amount;
  return undefined;
}

// Whether `owner` holds a token account for `mint`, counting the accounts the
// transaction created so far.
function holdsToken(
  network: SolanaNetwork,
  result: Plan,
  owner: string,
  mint: string,
): boolean {
  return (
    tokensOf(network, owner).some((token) => token.mint === mint) ||
    Object.values(result.tokenAccounts).some(
      (account) => account.owner === owner && account.mint === mint,
    )
  );
}

// Records the token account that the instruction creates, and charges its
// payer the rent, unless the owner already has it: the instruction is the
// idempotent one, which then does nothing.
function createTokenAccount(
  network: SolanaNetwork,
  result: Plan,
  instruction: Parameters<
    typeof parseCreateAssociatedTokenIdempotentInstruction
  >[0],
): { Custom: number } | undefined {
  const { accounts } =
    parseCreateAssociatedTokenIdempotentInstruction(instruction);
  const owner = accounts.owner.address;
  const mint = accounts.mint.address;
  const exists = holdsToken(network, result, owner, mint);
  result.tokenAccounts[accounts.ata.address] = { owner, mint };
  if (exists) return undefined;

  // The fake doesn't track a token account's own SOL, only what its payer
  // paid.
  const payer = accounts.payer.address;
  const payerChange = result.changes[payer] ?? 0n;
  if (balanceOf(network, payer) + payerChange < TOKEN_ACCOUNT_RENT)
    return { Custom: INSUFFICIENT_FUNDS };
  result.changes[payer] = payerChange - TOKEN_ACCOUNT_RENT;
  return undefined;
}

// Moves the tokens of a `transferChecked` instruction from its authority to
// the owner of its destination. The fake takes the authority as the source's
// owner, without checking the source's address. It knows the destination from
// an account creation earlier in the transaction, or as a token account it
// listed before.
function moveTokens(
  network: SolanaNetwork,
  result: Plan,
  instruction: Parameters<typeof parseTransferCheckedInstruction>[0],
): { Custom: number } | 'InvalidAccountData' | undefined {
  const { accounts, data } = parseTransferCheckedInstruction(instruction);
  const sender = accounts.authority.address;
  const mint = accounts.mint.address;
  const destination = accounts.destination.address;
  const recipient =
    result.tokenAccounts[destination] ?? tokenAccountAt(network, destination);
  if (
    !recipient ||
    recipient.mint !== mint ||
    !holdsToken(network, result, sender, mint)
  )
    return 'InvalidAccountData';

  const held =
    tokensOf(network, sender).find((token) => token.mint === mint)?.amount ??
    0n;
  const senderChanges = (result.tokenChanges[sender] ??= {});
  const senderChange = (senderChanges[mint] ??= {
    change: 0n,
    decimals: data.decimals,
  });
  if (held + senderChange.change < data.amount)
    return { Custom: INSUFFICIENT_FUNDS };
  senderChange.change -= data.amount;
  const recipientChanges = (result.tokenChanges[recipient.owner] ??= {});
  const recipientChange = (recipientChanges[mint] ??= {
    change: 0n,
    decimals: data.decimals,
  });
  recipientChange.change += data.amount;
  return undefined;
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
 * system transfer and the tokens of each token transfer, creates token
 * accounts, and lists the transaction for every account and token owner
 * involved. It ignores other instructions.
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
  for (const [account, lamports] of Object.entries(result.changes))
    networkLamports[account] = (networkLamports[account] ?? 0n) + lamports;

  const tokensSent = (sentTokens[network] ??= {});
  for (const [owner, byMint] of Object.entries(result.tokenChanges)) {
    const ownerTokens = (tokensSent[owner] ??= {});
    for (const [mint, { change, decimals }] of Object.entries(byMint)) {
      ownerTokens[mint] = {
        change: (ownerTokens[mint]?.change ?? 0n) + change,
        decimals,
      };
    }
  }
  for (const [pubkey, { owner, mint }] of Object.entries(result.tokenAccounts))
    rememberTokenAccount(pubkey, owner, mint);

  const involved = new Set([
    ...Object.keys(result.changes),
    ...Object.keys(result.tokenChanges),
  ]);
  const networkSent = (sentTransactions[network] ??= {});
  for (const account of involved)
    networkSent[account] = [sent, ...(networkSent[account] ?? [])];
  return { signature };
}
