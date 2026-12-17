import { address, type Address } from '@solana/kit';
import { describe, expect, it } from 'vitest';
import { USDC_MINT } from '../../__test__/usdc';
import {
  transferAmountToString,
  transferOf,
  type BalanceFacts,
  type TokenBalanceFacts,
} from '../transfer';

const ACCOUNT = address('9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM');
const OTHER = address('GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp');
const POOL = address('Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB');
const noInfo = () => undefined;

function usdc(
  accountIndex: number,
  owner: Address,
  amount: bigint,
): TokenBalanceFacts {
  return {
    accountIndex,
    mint: USDC_MINT,
    owner,
    uiTokenAmount: { amount: amount.toString(), decimals: 6 },
  };
}

function facts(overrides: Partial<BalanceFacts>): BalanceFacts {
  return {
    accountKeys: [ACCOUNT, OTHER],
    fee: 5000n,
    preBalances: [1_000_000_000n, 0n],
    postBalances: [999_995_000n, 0n],
    preTokenBalances: [],
    postTokenBalances: [],
    ...overrides,
  };
}

describe('transferOf', () => {
  it('returns a token send whose sender paid the deposit of the new token account', () => {
    const transfer = transferOf(
      ACCOUNT,
      facts({
        accountKeys: [ACCOUNT, OTHER, POOL, USDC_MINT],
        preBalances: [1_000_000_000n, 0n, 0n, 0n],
        postBalances: [1_000_000_000n - 5000n - 2_039_280n, 0n, 2_039_280n, 0n],
        preTokenBalances: [usdc(3, ACCOUNT, 5_000_000n)],
        postTokenBalances: [
          usdc(3, ACCOUNT, 2_500_000n),
          usdc(2, OTHER, 2_500_000n),
        ],
      }),
      noInfo,
    );

    expect(transfer).toEqual({
      kind: 'sent',
      change: -2_500_000n,
      token: { mint: USDC_MINT, decimals: 6 },
      counterparty: OTHER,
    });
  });

  it('returns a swap of SOL for a token as other, with the net SOL change', () => {
    const transfer = transferOf(
      ACCOUNT,
      facts({
        accountKeys: [ACCOUNT, POOL],
        preBalances: [1_000_000_000n, 5_000_000_000n],
        postBalances: [899_995_000n, 5_100_000_000n],
        preTokenBalances: [usdc(1, POOL, 50_000_000n)],
        postTokenBalances: [
          usdc(1, POOL, 40_000_000n),
          usdc(2, ACCOUNT, 10_000_000n),
        ],
      }),
      noInfo,
    );

    expect(transfer).toEqual({
      kind: 'other',
      change: -100_005_000n,
      token: null,
      counterparty: null,
    });
  });

  it('returns SOL received by an account that did not pay the fee', () => {
    const transfer = transferOf(
      ACCOUNT,
      facts({
        accountKeys: [OTHER, ACCOUNT],
        preBalances: [1_000_000_000n, 0n],
        postBalances: [499_995_000n, 500_000_000n],
      }),
      noInfo,
    );

    expect(transfer).toEqual({
      kind: 'received',
      change: 500_000_000n,
      token: null,
      counterparty: OTHER,
    });
  });
});

describe('transferAmountToString', () => {
  it('shows the size of a SOL change in whole SOL, without a sign', () => {
    expect(
      transferAmountToString({
        kind: 'sent',
        change: -4_100_000n,
        token: null,
        counterparty: null,
      }),
    ).toBe('0.0041');
  });

  it('shows a token change with the token decimals', () => {
    expect(
      transferAmountToString({
        kind: 'received',
        change: 12_500_000n,
        token: { mint: USDC_MINT, decimals: 6 },
        counterparty: null,
      }),
    ).toBe('12.5');
  });
});
