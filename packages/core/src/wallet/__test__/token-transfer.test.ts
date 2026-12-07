import { describe, expect, it } from 'vitest';
import { address, lamports } from '@solana/kit';
import {
  createsTokenAccount,
  hasTokensToSend,
  newTokenAccountRent,
  parseTokenAmount,
  parseTokenTransfer,
  tokenAmountToString,
  tokenTransferCost,
  tokenTransferRefusal,
  tokenTransferUnchecked,
  type TokenHolding,
  type TokenTransfer,
} from '../token-transfer';

// The recipient's token account for the mint.
const RECIPIENT_TOKEN_ACCOUNT = address(
  '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU',
);
const RECIPIENT = address('GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp');
const MINIMUM = lamports(890_880n);
const FEE = lamports(5000n);
const RENT = lamports(2_039_280n);
const WALLET_WITH_ACCOUNT = {
  isWallet: true,
  tokenAccount: RECIPIENT_TOKEN_ACCOUNT,
  hasTokenAccount: true,
  isUnused: false,
};
const WALLET_WITHOUT_ACCOUNT = {
  isWallet: true,
  tokenAccount: RECIPIENT_TOKEN_ACCOUNT,
  hasTokenAccount: false,
  isUnused: false,
};
const NOT_A_WALLET = {
  isWallet: false,
  tokenAccount: RECIPIENT_TOKEN_ACCOUNT,
  hasTokenAccount: false,
  isUnused: false,
};

// 12.5 USDC.
const HOLDING: TokenHolding = {
  source: address('So11111111111111111111111111111111111111112'),
  mint: address('4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU'),
  decimals: 6,
  amount: 12_500_000n,
};

function transferOf(amount: bigint): TokenTransfer {
  return { recipient: RECIPIENT, amount };
}

describe('parseTokenAmount', () => {
  it('returnsTheAmountInTheSmallestUnit_forTheTokensDecimals', () => {
    expect(parseTokenAmount(' 0.25 ', 6)).toBe(250_000n);
    expect(parseTokenAmount('3', 0)).toBe(3n);
  });

  it('returnsNull_forZeroTextOrMoreDecimalsThanTheToken', () => {
    expect(parseTokenAmount('0', 6)).toBeNull();
    expect(parseTokenAmount('abc', 6)).toBeNull();
    expect(parseTokenAmount('-1', 6)).toBeNull();
    expect(parseTokenAmount('0.0000001', 6)).toBeNull();
  });
});

describe('parseTokenTransfer', () => {
  it('returnsTheTransfer_forAnAddressAndAnAmount', () => {
    expect(parseTokenTransfer(` ${RECIPIENT} `, '1.5', 6)).toEqual(
      transferOf(1_500_000n),
    );
  });

  it('returnsNull_whenAddressOrAmountIsInvalid', () => {
    expect(parseTokenTransfer('not an address', '1.5', 6)).toBeNull();
    expect(parseTokenTransfer(RECIPIENT, '0.5', 0)).toBeNull();
  });
});

describe('tokenTransferCost', () => {
  it('returnsTheFee_whenTheRecipientHasItsTokenAccount', () => {
    expect(
      tokenTransferCost({ fee: FEE, recipient: WALLET_WITH_ACCOUNT }),
    ).toBe(FEE);
  });

  it('addsTheRent_whenTheSendCreatesTheTokenAccount', () => {
    expect(
      tokenTransferCost({
        fee: FEE,
        recipient: WALLET_WITHOUT_ACCOUNT,
        tokenAccountRent: RENT,
      }),
    ).toBe(FEE + RENT);
  });

  it('returnsUndefined_whileTheRecipientOrTheRentLoads', () => {
    expect(tokenTransferCost({ fee: FEE })).toBeUndefined();
    expect(
      tokenTransferCost({ fee: FEE, recipient: WALLET_WITHOUT_ACCOUNT }),
    ).toBeUndefined();
  });
});

describe('tokenTransferRefusal', () => {
  const facts = {
    balance: lamports(10_000_000n),
    fee: FEE,
    rentExemptMinimum: MINIMUM,
    recipient: WALLET_WITHOUT_ACCOUNT,
    tokenAccountRent: RENT,
  };

  it('returnsNull_forAllOfTheTokensAndEnoughSolForTheFeeAndRent', () => {
    expect(
      tokenTransferRefusal(HOLDING, transferOf(12_500_000n), facts),
    ).toBeNull();
  });

  it('refuses_whenTheRecipientIsNotAWallet', () => {
    expect(
      tokenTransferRefusal(HOLDING, transferOf(1n), {
        ...facts,
        recipient: NOT_A_WALLET,
      }),
    ).toEqual({ reason: 'recipient-not-wallet' });
  });

  it('refuses_whenTheRecipientsTokenAccountIsTheSource', () => {
    expect(
      tokenTransferRefusal(
        { ...HOLDING, source: RECIPIENT_TOKEN_ACCOUNT },
        transferOf(1n),
        { ...facts, recipient: WALLET_WITH_ACCOUNT },
      ),
    ).toEqual({ reason: 'recipient-is-source' });
  });

  it('returnsNull_whenTheSenderGathersTokensFromAnotherOfItsAccounts', () => {
    // HOLDING's source isn't the recipient's token account for the mint, as
    // when the recipient is the sender and the tokens are in another account.
    expect(
      tokenTransferRefusal(HOLDING, transferOf(1n), {
        ...facts,
        recipient: WALLET_WITH_ACCOUNT,
      }),
    ).toBeNull();
  });

  it('refuses_whenTheAmountIsMoreThanTheAccountHolds', () => {
    expect(
      tokenTransferRefusal(HOLDING, transferOf(12_500_001n), facts),
    ).toEqual({ reason: 'insufficient-tokens' });
  });

  it('refuses_whenTheSolBalanceCannotPayTheFeeAndRent', () => {
    expect(
      tokenTransferRefusal(HOLDING, transferOf(1n), {
        ...facts,
        balance: lamports(FEE + RENT - 1n),
      }),
    ).toEqual({ reason: 'insufficient-sol', cost: FEE + RENT });
  });

  it('refuses_whenPayingLeavesTheSenderBelowTheMinimum', () => {
    expect(
      tokenTransferRefusal(HOLDING, transferOf(1n), {
        ...facts,
        balance: lamports(FEE + RENT + 1n),
      }),
    ).toEqual({
      reason: 'sender-below-minimum',
      cost: FEE + RENT,
      minimum: MINIMUM,
    });
  });

  it('chargesNoRent_whenTheRecipientHasItsTokenAccount', () => {
    expect(
      tokenTransferRefusal(HOLDING, transferOf(1n), {
        ...facts,
        balance: lamports(FEE + MINIMUM),
        recipient: WALLET_WITH_ACCOUNT,
      }),
    ).toBeNull();
  });

  it('skipsTheSolCheck_whileTheRecipientLoads', () => {
    expect(
      tokenTransferRefusal(HOLDING, transferOf(1n), {
        balance: lamports(0n),
        fee: FEE,
      }),
    ).toBeNull();
  });
});

describe('createsTokenAccount', () => {
  it('returnsTrue_whenTheRecipientIsAWalletWithoutATokenAccount', () => {
    expect(createsTokenAccount(WALLET_WITHOUT_ACCOUNT)).toBe(true);
  });

  it('returnsFalse_whenTheRecipientHasItsTokenAccountOrIsNotAWallet', () => {
    expect(createsTokenAccount(WALLET_WITH_ACCOUNT)).toBe(false);
    expect(createsTokenAccount(NOT_A_WALLET)).toBe(false);
  });

  it('returnsUndefined_whileTheRecipientLoads', () => {
    expect(createsTokenAccount(undefined)).toBeUndefined();
  });
});

describe('newTokenAccountRent', () => {
  it('returnsTheRent_whenTheRecipientHasNoTokenAccount', () => {
    expect(
      newTokenAccountRent({
        recipient: WALLET_WITHOUT_ACCOUNT,
        tokenAccountRent: RENT,
      }),
    ).toBe(RENT);
  });

  it('returnsUndefined_whenTheRecipientHasItsTokenAccountOrHasNotLoaded', () => {
    expect(
      newTokenAccountRent({
        recipient: WALLET_WITH_ACCOUNT,
        tokenAccountRent: RENT,
      }),
    ).toBeUndefined();
    expect(newTokenAccountRent({ tokenAccountRent: RENT })).toBeUndefined();
  });

  it('returnsUndefined_whenTheRecipientIsNotAWallet', () => {
    expect(
      newTokenAccountRent({ recipient: NOT_A_WALLET, tokenAccountRent: RENT }),
    ).toBeUndefined();
  });
});

describe('tokenTransferUnchecked', () => {
  it('returnsTrue_untilTheRecipientAnswerLoads', () => {
    expect(tokenTransferUnchecked({ fee: FEE })).toBe(true);
    expect(tokenTransferUnchecked({ recipient: WALLET_WITH_ACCOUNT })).toBe(
      false,
    );
  });

  it('returnsTrue_untilTheRentLoads_whenTheSendCreatesTheTokenAccount', () => {
    expect(tokenTransferUnchecked({ recipient: WALLET_WITHOUT_ACCOUNT })).toBe(
      true,
    );
    expect(
      tokenTransferUnchecked({
        recipient: WALLET_WITHOUT_ACCOUNT,
        tokenAccountRent: RENT,
      }),
    ).toBe(false);
  });

  it('returnsFalse_withoutTheRent_whenTheRecipientIsNotAWallet', () => {
    expect(tokenTransferUnchecked({ recipient: NOT_A_WALLET })).toBe(false);
  });
});

describe('hasTokensToSend', () => {
  it('returnsFalse_onlyForAnEmptiedToken', () => {
    expect(hasTokensToSend(HOLDING)).toBe(true);
    expect(hasTokensToSend({ ...HOLDING, amount: 0n })).toBe(false);
  });
});

describe('tokenAmountToString', () => {
  it('showsWholeTokens_withoutTrailingZeros', () => {
    expect(tokenAmountToString(HOLDING)).toBe('12.5');
    expect(tokenAmountToString({ ...HOLDING, amount: 0n })).toBe('0');
    expect(tokenAmountToString({ ...HOLDING, amount: 1n, decimals: 9 })).toBe(
      '0.000000001',
    );
    expect(tokenAmountToString({ ...HOLDING, amount: 7n, decimals: 0 })).toBe(
      '7',
    );
  });
});
