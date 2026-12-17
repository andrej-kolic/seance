/**
 * The fake Solana RPC's chain, one per network: each account's balance,
 * transactions and tokens, and the transfers sent to it. On every network,
 * every account starts with 1.5 SOL, three sample transactions and two sample
 * tokens, so any wallet that connects shows some; after `turnOnDemoSamples`,
 * eight transactions and seven tokens. `resetBalances`,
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
  address as toAddress,
  decompileTransactionMessage,
  getAddressDecoder,
  getAddressEncoder,
  getBase58Decoder,
  getBase58Encoder,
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

/**
 * What a transaction moved for the account a test lists it under: SOL, or
 * the token in `token`, `amount` of it in its smallest unit. 0.5 SOL received:
 *
 * ```ts
 * { direction: 'received', amount: 500_000_000n, counterparty: '2GE1…' }
 * ```
 */
export interface FakeTransfer {
  readonly direction: 'sent' | 'received';
  readonly amount: bigint;
  readonly counterparty: string;
  /** Left out for SOL. */
  readonly token?: { readonly mint: string; readonly decimals: number };
}

/** A transaction the fake RPC lists for an account, newest first. */
export interface FakeTransaction {
  readonly signature: string;
  /** Seconds since 1970, or null for a transaction with no block time. */
  readonly blockTime: number | null;
  readonly failed?: boolean;
  /** Left out for a transaction that moved nothing but its fee. */
  readonly transfer?: FakeTransfer;
}

// How much of a token one owner's sends changed, in the token's smallest
// unit, such as { change: -250_000n, decimals: 6 } for 0.25 USDC sent.
interface TokenChange {
  change: bigint;
  decimals: number;
}

/**
 * What a transaction changed, as `getTransaction` reports it: each account's
 * change in lamports, the fee included, and each owner's change of each
 * token, by mint. Every account in `lamports` or `tokens` is in the
 * transaction, even with a change of 0n, as in a failed one.
 */
export interface TransactionRecord {
  readonly signature: string;
  readonly blockTime: number | null;
  readonly failed: boolean;
  readonly feePayer: string;
  readonly fee: bigint;
  readonly lamports: Readonly<Record<string, bigint>>;
  readonly tokens: Readonly<
    Record<string, Readonly<Record<string, TokenChange>>>
  >;
}

// What `transaction`, listed for `account`, changed. The sender pays the fee.
const FEE = BigInt(FEE_PER_SIGNATURE);

function recordOf(
  account: string,
  transaction: FakeTransaction,
): TransactionRecord {
  const { signature, blockTime, transfer } = transaction;
  const failed = transaction.failed ?? false;
  const sender =
    transfer?.direction === 'received' ? transfer.counterparty : account;
  const lamports: Record<string, bigint> = { [sender]: -FEE };
  const tokens: Record<string, Record<string, TokenChange>> = {};
  if (transfer) {
    const recipient =
      transfer.direction === 'sent' ? transfer.counterparty : account;
    const moved = failed ? 0n : transfer.amount;
    if (transfer.token) {
      const { mint, decimals } = transfer.token;
      tokens[sender] = { [mint]: { change: -moved, decimals } };
      tokens[recipient] = { [mint]: { change: moved, decimals } };
    } else {
      lamports[sender] = -FEE - moved;
      lamports[recipient] = moved;
    }
  }
  return {
    signature,
    blockTime,
    failed,
    feePayer: sender,
    fee: FEE,
    lamports,
    tokens,
  };
}

// Who sends to and receives from every account in the samples: a valid
// address, 32 bytes of 9 in base58.
const SAMPLE_COUNTERPARTY = getBase58Decoder().decode(
  new Uint8Array(32).fill(9),
);

// Whether every account gets the demo samples instead of the test samples.
let demoSamples = false;

/**
 * Gives every account the demo samples from now on: eight transactions and
 * seven tokens instead of three and two, so the app on the mock fills the
 * dashboard's cards past their 5 rows and `/transactions` shows "Load more".
 * The in-app mock turns them on; tests keep the smaller samples, whose rows
 * they count. Resets keep them.
 */
export function turnOnDemoSamples(): void {
  demoSamples = true;
}

// A valid signature, 64 bytes in base58: `account`'s 32 bytes, then 32 times
// `index`, so `sampleAt` can tell whose sample it is from the signature alone,
// as `getTransaction` must.
function sampleSignature(account: string, index: number): string {
  const bytes = new Uint8Array(64).fill(index);
  bytes.set(getAddressEncoder().encode(toAddress(account)));
  return getBase58Decoder().decode(bytes);
}

// `account`'s sample transactions, newest first: 0.5 SOL received, a failed
// send of 0.1 SOL, and 12.5 devnet USDC received; the demo samples add five
// older ones, two of them the demo tokens received.
function sampleTransactions(account: string): readonly FakeTransaction[] {
  const samples: readonly FakeTransaction[] = [
    {
      signature: sampleSignature(account, 1),
      blockTime: Date.UTC(2026, 11, 3, 9) / 1000,
      transfer: {
        direction: 'received',
        amount: 500_000_000n,
        counterparty: SAMPLE_COUNTERPARTY,
      },
    },
    {
      signature: sampleSignature(account, 2),
      blockTime: Date.UTC(2026, 11, 2, 15, 30) / 1000,
      failed: true,
      transfer: {
        direction: 'sent',
        amount: 100_000_000n,
        counterparty: SAMPLE_COUNTERPARTY,
      },
    },
    {
      signature: sampleSignature(account, 3),
      blockTime: Date.UTC(2026, 11, 1, 8) / 1000,
      transfer: {
        direction: 'received',
        amount: 12_500_000n,
        counterparty: SAMPLE_COUNTERPARTY,
        token: { mint: DEVNET_USDC_MINT, decimals: 6 },
      },
    },
  ];
  if (!demoSamples) return samples;
  const demo: readonly FakeTransfer[] = [
    {
      direction: 'sent',
      amount: 50_000_000n,
      counterparty: SAMPLE_COUNTERPARTY,
    },
    demoTokenReceived(DEMO_WHOLE_TOKEN),
    {
      direction: 'received',
      amount: 1_000_000_000n,
      counterparty: SAMPLE_COUNTERPARTY,
    },
    demoTokenReceived(DEMO_SIX_DECIMAL_TOKEN),
    {
      direction: 'sent',
      amount: 200_000_000n,
      counterparty: SAMPLE_COUNTERPARTY,
    },
  ];
  return [
    ...samples,
    ...demo.map((transfer, at) => ({
      signature: sampleSignature(account, samples.length + at + 1),
      // A day apart, from noon on 30 November 2026 back.
      blockTime: Date.UTC(2026, 10, 30 - at, 12) / 1000,
      transfer,
    })),
  ];
}

// The whole of `token` received from the sample counterparty.
function demoTokenReceived({
  mint,
  amount,
  decimals,
}: FakeToken): FakeTransfer {
  return {
    direction: 'received',
    amount,
    counterparty: SAMPLE_COUNTERPARTY,
    token: { mint, decimals },
  };
}

// The sample transaction whose signature is `signature`, or undefined when
// it isn't one.
function sampleAt(signature: string) {
  const bytes = getBase58Encoder().encode(signature);
  const index = bytes[32];
  if (
    bytes.length !== 64 ||
    index === undefined ||
    index < 1 ||
    bytes.subarray(32).some((byte) => byte !== index)
  )
    return undefined;
  const account = getAddressDecoder().decode(bytes.subarray(0, 32));
  const transaction = sampleTransactions(account)[index - 1];
  return transaction && recordOf(account, transaction);
}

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
  Record<SolanaNetwork, Record<string, TransactionRecord[]>>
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
 * which wins. Every other address has three sample transactions: 0.5 SOL
 * received, a failed send of 0.1 SOL and 12.5 USDC received, or eight after
 * `turnOnDemoSamples`. Tests call it before each test.
 * @example
 * resetTransactions({
 *   [address]: [{
 *     signature, blockTime: 1_764_756_000,
 *     transfer: { direction: 'sent', amount: 4_100_000n, counterparty },
 *   }],
 * }, { testnet: { [address]: [] } })
 */
export function resetTransactions(
  accounts: Transactions = {},
  byNetwork: Readonly<Partial<Record<SolanaNetwork, Transactions>>> = {},
): void {
  transactions = accounts;
  networkTransactions = byNetwork;
  sentTransactions = {};
}

/**
 * The transactions that list `account` on `network`, newest first: those it
 * sent or received since the last reset, then the ones it was given.
 */
export function transactionsOf(
  network: SolanaNetwork,
  account: string,
): readonly TransactionRecord[] {
  const given =
    networkTransactions[network]?.[account] ??
    transactions[account] ??
    sampleTransactions(account);
  return [
    ...(sentTransactions[network]?.[account] ?? []),
    ...given.map((transaction) => recordOf(account, transaction)),
  ];
}

/**
 * The transaction `signature` on `network`, or undefined when the fake has
 * none: one sent since the last reset, one a test gave, or a sample.
 */
export function transactionAt(
  network: SolanaNetwork,
  signature: string,
): TransactionRecord | undefined {
  for (const listed of Object.values(sentTransactions[network] ?? {})) {
    const sent = listed.find((record) => record.signature === signature);
    if (sent) return sent;
  }
  for (const given of [networkTransactions[network] ?? {}, transactions]) {
    for (const [account, listed] of Object.entries(given)) {
      const found = listed.find(
        (transaction) => transaction.signature === signature,
      );
      if (found) return recordOf(account, found);
    }
  }
  return sampleAt(signature);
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
  { mint: sampleMint(7), amount: 250_000_000n, decimals: 9 },
];

// The five tokens the demo samples add, none of which the app knows, with
// decimals from 0 to 9: amounts 1500000, 42.5, 0.001, 3.75 and 7.
const DEMO_WHOLE_TOKEN: FakeToken = {
  mint: sampleMint(10),
  amount: 1_500_000n,
  decimals: 0,
};
const DEMO_SIX_DECIMAL_TOKEN: FakeToken = {
  mint: sampleMint(11),
  amount: 42_500_000n,
  decimals: 6,
};
const DEMO_TOKENS: readonly FakeToken[] = [
  DEMO_WHOLE_TOKEN,
  DEMO_SIX_DECIMAL_TOKEN,
  { mint: sampleMint(12), amount: 1_000_000n, decimals: 9 },
  { mint: sampleMint(13), amount: 375n, decimals: 2 },
  { mint: sampleMint(14), amount: 7_000n, decimals: 3 },
];

// A valid mint address: 32 bytes of `byte` in base58.
function sampleMint(byte: number): string {
  return getBase58Decoder().decode(new Uint8Array(32).fill(byte));
}

type Tokens = Readonly<Record<string, readonly FakeToken[]>>;

let tokens: Tokens = {};
let networkTokens: Readonly<Partial<Record<SolanaNetwork, Tokens>>> = {};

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
 * Every other address keeps the two sample tokens, or seven after
 * `turnOnDemoSamples`. Tests call it before each test.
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
    networkTokens[network]?.[account] ??
    tokens[account] ??
    (demoSamples ? [...SAMPLE_TOKENS, ...DEMO_TOKENS] : SAMPLE_TOKENS);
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

/**
 * Returns the owner and mint of the token account at `address`, or undefined
 * when the fake hasn't listed or created it.
 */
export function tokenAccountOwner(address: string) {
  return tokenAccounts.get(address);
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
    listed.some((record) => record.signature === signature),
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
 * accounts, and records the transaction for every account and token owner
 * involved, so `transactionAt` finds it. It ignores other instructions.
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

  const sent: TransactionRecord = {
    signature,
    blockTime: Math.floor(Date.now() / 1000),
    failed: false,
    feePayer,
    fee: feeOf(new Uint8Array(messageBytes)),
    lamports: result.changes,
    tokens: result.tokenChanges,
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
