import { address } from '@solana/kit';
import type { Transfer } from '@repo/core';
import { signedAmount, transferAction, transferTitle } from '../transfer-text';

const COUNTERPARTY = address('GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp');
const UNKNOWN_MINT = address('Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB');

const solSent: Transfer = {
  kind: 'sent',
  change: -4_100_000n,
  token: null,
  counterparty: COUNTERPARTY,
};
const unknownTokenReceived: Transfer = {
  kind: 'received',
  change: 7n,
  token: { mint: UNKNOWN_MINT, decimals: 0 },
  counterparty: null,
};
const swap: Transfer = {
  kind: 'other',
  change: -100_005_000n,
  token: null,
  counterparty: null,
};

describe('transferTitle', () => {
  it('namesTheShortenedCounterparty_forATransfer', () => {
    expect(transferTitle(solSent)).toBe('Sent to GDDM…RzMp');
  });

  it('namesTheAsset_whenNoCounterpartyIsKnown', () => {
    expect(transferTitle(unknownTokenReceived)).toBe('Received Es9v…wNYB');
  });

  it('saysTransaction_forASwapOrWhileLoading', () => {
    expect(transferTitle(swap)).toBe('Transaction');
    expect(transferTitle(undefined)).toBe('Transaction');
  });
});

describe('transferAction', () => {
  it('namesTheDirectionAndAsset', () => {
    expect(transferAction(solSent)).toBe('Sent SOL');
    expect(transferAction(swap)).toBe('Transaction');
  });
});

describe('signedAmount', () => {
  it('signsTheAmountByDirection', () => {
    expect(signedAmount(solSent)).toBe('-0.0041 SOL');
    expect(signedAmount(unknownTokenReceived)).toBe('+7 Es9v…wNYB');
    expect(signedAmount(swap)).toBe('-0.100005 SOL');
  });
});
