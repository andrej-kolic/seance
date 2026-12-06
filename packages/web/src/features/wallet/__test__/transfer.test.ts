import { address, lamports } from '@solana/kit';
import type { SolTransfer } from '@repo/core';
import { solTransferProblem } from '../transfer';

const SENDER = 'So11111111111111111111111111111111111111112';
const RECIPIENT = address('GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp');
const MINIMUM = lamports(890_880n);
const FEE = lamports(5000n);

function transferOf(amount: bigint): SolTransfer {
  return { destination: RECIPIENT, amount: lamports(amount) };
}

describe('solTransferProblem', () => {
  it('returnsNull_whenTheNetworkWouldAcceptTheTransfer', () => {
    expect(
      solTransferProblem(SENDER, transferOf(1n), {
        balance: lamports(1_000_000n),
      }),
    ).toBeNull();
  });

  it('saysNotEnoughSol_whenAmountAndFeeExceedBalance', () => {
    expect(
      solTransferProblem(SENDER, transferOf(1_000_000n), {
        balance: lamports(1_000_000n),
        fee: FEE,
      }),
    ).toBe('Not enough SOL for this amount and the network fee.');
  });

  it('asksToLeaveTheMinimumOrSendAll_whenSenderWouldKeepLessThanIt', () => {
    expect(
      solTransferProblem(SENDER, transferOf(10_000_000n - 5000n - 890_879n), {
        balance: lamports(10_000_000n),
        fee: FEE,
        rentExemptMinimum: MINIMUM,
      }),
    ).toBe(
      'Leave at least 0.00089088 SOL in the account, or send all of it (0.009995 SOL).',
    );
  });

  it('asksForTheMinimum_whenRecipientIsEmptyAndAmountIsBelowIt', () => {
    expect(
      solTransferProblem(SENDER, transferOf(890_879n), {
        rentExemptMinimum: MINIMUM,
        recipientBalance: lamports(0n),
      }),
    ).toBe(
      "The recipient's account is empty: send at least 0.00089088 SOL to open it.",
    );
  });

  it('asksToLeaveTheMinimum_whenSenderSendsToItselfAndWouldKeepLessThanIt', () => {
    expect(
      solTransferProblem(
        SENDER,
        { destination: address(SENDER), amount: lamports(1n) },
        {
          balance: lamports(MINIMUM + 4999n),
          fee: FEE,
          rentExemptMinimum: MINIMUM,
        },
      ),
    ).toBe('Leave at least 0.00089088 SOL in the account.');
  });

  it('asksForTheMissingPart_whenRecipientHoldsLessThanTheMinimum', () => {
    expect(
      solTransferProblem(SENDER, transferOf(1n), {
        rentExemptMinimum: MINIMUM,
        recipientBalance: lamports(100_000n),
      }),
    ).toBe(
      "The recipient's account holds less than 0.00089088 SOL: send at least 0.00079088 SOL.",
    );
  });
});
