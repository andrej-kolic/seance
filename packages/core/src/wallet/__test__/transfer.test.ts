import { describe, expect, it } from 'vitest';
import { address, lamports } from '@solana/kit';
import {
  parseTransfer,
  recipientCheckPending,
  transferRefusal,
  type Transfer,
} from '../transfer';

const SENDER = address('So11111111111111111111111111111111111111112');
const RECIPIENT = address('GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp');
const MINIMUM = lamports(890_880n);
const FEE = lamports(5000n);

function transferOf(amount: bigint): Transfer {
  return { destination: RECIPIENT, amount: lamports(amount) };
}

describe('parseTransfer', () => {
  it('returnsTheTransfer_forAnAddressAndAnAmount', () => {
    expect(parseTransfer(` ${RECIPIENT} `, '1.5')).toEqual(
      transferOf(1_500_000_000n),
    );
  });

  it('returnsNull_whenAddressOrAmountIsInvalid', () => {
    expect(parseTransfer('not an address', '1.5')).toBeNull();
    expect(parseTransfer(RECIPIENT, '0')).toBeNull();
  });
});

describe('transferRefusal', () => {
  it('returnsNull_whenEveryAccountEndsEmptyOrAtTheMinimum', () => {
    const facts = {
      balance: lamports(10_000_000n),
      fee: FEE,
      rentExemptMinimum: MINIMUM,
      recipientBalance: lamports(0n),
    };

    expect(
      transferRefusal(SENDER, transferOf(10_000_000n - 5000n), facts),
    ).toBeNull();
    expect(
      transferRefusal(
        SENDER,
        transferOf(10_000_000n - 5000n - 890_880n),
        facts,
      ),
    ).toBeNull();
  });

  it('refusesForFunds_whenAmountAndFeeExceedBalance', () => {
    expect(
      transferRefusal(SENDER, transferOf(1_000_000n), {
        balance: lamports(1_000_000n),
        fee: FEE,
      }),
    ).toEqual({ reason: 'insufficient-funds' });
  });

  it('countsTheFeePerSignature_whileTheFeeLoads', () => {
    expect(
      transferRefusal(SENDER, transferOf(1_000_000n - 4999n), {
        balance: lamports(1_000_000n),
      }),
    ).toEqual({ reason: 'insufficient-funds' });
    expect(
      transferRefusal(SENDER, transferOf(1_000_000n - 5000n), {
        balance: lamports(1_000_000n),
      }),
    ).toBeNull();
  });

  it('givesTheMinimumAndTheSendAllAmount_whenSenderWouldKeepLessThanTheMinimum', () => {
    expect(
      transferRefusal(SENDER, transferOf(10_000_000n - 5000n - 890_879n), {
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
      transferRefusal(SENDER, transferOf(890_879n), {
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

    expect(transferRefusal(SENDER, transferOf(790_879n), facts)).toEqual({
      reason: 'recipient-below-minimum',
      minimum: MINIMUM,
      smallestAmount: 790_880n,
    });
    expect(transferRefusal(SENDER, transferOf(790_880n), facts)).toBeNull();
  });

  it('chargesOnlyTheFee_whenSenderSendsToItself', () => {
    const toSelf = { destination: SENDER, amount: lamports(500_000n) };

    expect(
      transferRefusal(SENDER, toSelf, {
        balance: lamports(1_000_000n),
        fee: FEE,
        rentExemptMinimum: MINIMUM,
        recipientBalance: lamports(1_000_000n),
      }),
    ).toBeNull();
    expect(
      transferRefusal(SENDER, toSelf, {
        balance: lamports(MINIMUM + 4999n),
        fee: FEE,
        rentExemptMinimum: MINIMUM,
      }),
    ).toEqual({ reason: 'sender-below-minimum', minimum: MINIMUM });
  });

  it('letsTheSenderStayBelowTheMinimum_whenItWasAlreadyBelowIt', () => {
    expect(
      transferRefusal(SENDER, transferOf(100_000n), {
        balance: lamports(500_000n),
        fee: FEE,
        rentExemptMinimum: MINIMUM,
      }),
    ).toBeNull();
  });

  it('skipsTheMinimumChecks_whileTheMinimumLoads', () => {
    expect(
      transferRefusal(SENDER, transferOf(1n), {
        balance: lamports(10_000n),
        fee: FEE,
        recipientBalance: lamports(0n),
      }),
    ).toBeNull();
  });
});

describe('recipientCheckPending', () => {
  it('returnsTrue_whileRecipientBalanceLoadsAndAmountIsBelowTheMinimum', () => {
    expect(
      recipientCheckPending(SENDER, transferOf(890_879n), {
        rentExemptMinimum: MINIMUM,
      }),
    ).toBe(true);
  });

  it('returnsFalse_whenTheAmountAloneReachesTheMinimumOrTheBalanceIsKnown', () => {
    expect(
      recipientCheckPending(SENDER, transferOf(890_880n), {
        rentExemptMinimum: MINIMUM,
      }),
    ).toBe(false);
    expect(
      recipientCheckPending(SENDER, transferOf(1n), {
        rentExemptMinimum: MINIMUM,
        recipientBalance: lamports(0n),
      }),
    ).toBe(false);
  });

  it('returnsFalse_whenSenderSendsToItself', () => {
    expect(
      recipientCheckPending(
        SENDER,
        { destination: SENDER, amount: lamports(1n) },
        { rentExemptMinimum: MINIMUM },
      ),
    ).toBe(false);
  });
});
