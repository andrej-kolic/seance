import { describe, expect, it } from 'vitest';
import {
  address,
  createNoopSigner,
  lamports,
  singleInstructionPlan,
} from '@solana/kit';
import { getTransferSolInstruction } from '@solana-program/system';
import {
  parseSolTransfer,
  solRecipientUnchecked,
  solTransferInstructionPlan,
  solTransferRefusal,
  type SolTransfer,
} from '../sol-transfer';

const SENDER = address('So11111111111111111111111111111111111111112');
const RECIPIENT = address('GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp');
const MINIMUM = lamports(890_880n);
const FEE = lamports(5000n);

function transferOf(amount: bigint): SolTransfer {
  return { destination: RECIPIENT, amount: lamports(amount) };
}

describe('parseSolTransfer', () => {
  it('returnsTheTransfer_forAnAddressAndAnAmount', () => {
    expect(parseSolTransfer(` ${RECIPIENT} `, '1.5')).toEqual(
      transferOf(1_500_000_000n),
    );
  });

  it('returnsNull_whenAddressOrAmountIsInvalid', () => {
    expect(parseSolTransfer('not an address', '1.5')).toBeNull();
    expect(parseSolTransfer(RECIPIENT, '0')).toBeNull();
  });
});

describe('solTransferInstructionPlan', () => {
  it('returnsTheSystemProgramTransferOfTheAmount_signedByTheOwner', () => {
    const owner = createNoopSigner(SENDER);
    expect(
      solTransferInstructionPlan(owner, transferOf(1_500_000_000n)),
    ).toEqual(
      singleInstructionPlan(
        getTransferSolInstruction({
          source: owner,
          destination: RECIPIENT,
          amount: 1_500_000_000n,
        }),
      ),
    );
  });
});

describe('solTransferRefusal', () => {
  it('returnsNull_whenEveryAccountEndsEmptyOrAtTheMinimum', () => {
    const facts = {
      balance: lamports(10_000_000n),
      fee: FEE,
      rentExemptMinimum: MINIMUM,
      recipientBalance: lamports(0n),
    };

    expect(
      solTransferRefusal(SENDER, transferOf(10_000_000n - 5000n), facts),
    ).toBeNull();
    expect(
      solTransferRefusal(
        SENDER,
        transferOf(10_000_000n - 5000n - 890_880n),
        facts,
      ),
    ).toBeNull();
  });

  it('refusesForFunds_whenAmountAndFeeExceedBalance', () => {
    expect(
      solTransferRefusal(SENDER, transferOf(1_000_000n), {
        balance: lamports(1_000_000n),
        fee: FEE,
      }),
    ).toEqual({ reason: 'insufficient-funds' });
  });

  it('countsTheFeePerSignature_whileTheFeeLoads', () => {
    expect(
      solTransferRefusal(SENDER, transferOf(1_000_000n - 4999n), {
        balance: lamports(1_000_000n),
      }),
    ).toEqual({ reason: 'insufficient-funds' });
    expect(
      solTransferRefusal(SENDER, transferOf(1_000_000n - 5000n), {
        balance: lamports(1_000_000n),
      }),
    ).toBeNull();
  });

  it('givesTheMinimumAndTheSendAllAmount_whenSenderWouldKeepLessThanTheMinimum', () => {
    expect(
      solTransferRefusal(SENDER, transferOf(10_000_000n - 5000n - 890_879n), {
        balance: lamports(10_000_000n),
        fee: FEE,
        rentExemptMinimum: MINIMUM,
      }),
    ).toEqual({
      reason: 'sender-below-minimum',
      minimum: MINIMUM,
      sendAll: 10_000_000n - 5000n,
    });
  });

  it('givesTheMinimum_whenRecipientIsEmptyAndAmountIsBelowIt', () => {
    expect(
      solTransferRefusal(SENDER, transferOf(890_879n), {
        rentExemptMinimum: MINIMUM,
        recipientBalance: lamports(0n),
      }),
    ).toEqual({
      reason: 'recipient-below-minimum',
      minimum: MINIMUM,
      smallestAmount: MINIMUM,
    });
  });

  it('givesTheSmallestAmount_whenRecipientHoldsLessThanTheMinimum', () => {
    const facts = {
      rentExemptMinimum: MINIMUM,
      recipientBalance: lamports(100_000n),
    };

    expect(solTransferRefusal(SENDER, transferOf(790_879n), facts)).toEqual({
      reason: 'recipient-below-minimum',
      minimum: MINIMUM,
      smallestAmount: 790_880n,
    });
    expect(solTransferRefusal(SENDER, transferOf(790_880n), facts)).toBeNull();
  });

  it('chargesOnlyTheFee_whenSenderSendsToItself', () => {
    const toSelf = { destination: SENDER, amount: lamports(500_000n) };

    expect(
      solTransferRefusal(SENDER, toSelf, {
        balance: lamports(1_000_000n),
        fee: FEE,
        rentExemptMinimum: MINIMUM,
        recipientBalance: lamports(1_000_000n),
      }),
    ).toBeNull();
    expect(
      solTransferRefusal(SENDER, toSelf, {
        balance: lamports(MINIMUM + 4999n),
        fee: FEE,
        rentExemptMinimum: MINIMUM,
      }),
    ).toEqual({ reason: 'sender-below-minimum', minimum: MINIMUM });
  });

  it('letsTheSenderStayBelowTheMinimum_whenItWasAlreadyBelowIt', () => {
    expect(
      solTransferRefusal(SENDER, transferOf(100_000n), {
        balance: lamports(500_000n),
        fee: FEE,
        rentExemptMinimum: MINIMUM,
      }),
    ).toBeNull();
  });

  it('skipsTheMinimumChecks_whileTheMinimumLoads', () => {
    expect(
      solTransferRefusal(SENDER, transferOf(1n), {
        balance: lamports(10_000n),
        fee: FEE,
        recipientBalance: lamports(0n),
      }),
    ).toBeNull();
  });
});

describe('solRecipientUnchecked', () => {
  it('returnsTrue_whileRecipientBalanceLoadsAndAmountIsBelowTheMinimum', () => {
    expect(
      solRecipientUnchecked(SENDER, transferOf(890_879n), {
        rentExemptMinimum: MINIMUM,
      }),
    ).toBe(true);
  });

  it('returnsFalse_whenTheAmountAloneReachesTheMinimumOrTheBalanceIsKnown', () => {
    expect(
      solRecipientUnchecked(SENDER, transferOf(890_880n), {
        rentExemptMinimum: MINIMUM,
      }),
    ).toBe(false);
    expect(
      solRecipientUnchecked(SENDER, transferOf(1n), {
        rentExemptMinimum: MINIMUM,
        recipientBalance: lamports(0n),
      }),
    ).toBe(false);
  });

  it('returnsFalse_whenSenderSendsToItself', () => {
    expect(
      solRecipientUnchecked(
        SENDER,
        { destination: SENDER, amount: lamports(1n) },
        { rentExemptMinimum: MINIMUM },
      ),
    ).toBe(false);
  });
});
