import { address, lamports } from '@solana/kit';
import type { TokenHolding, SolTransfer } from '@repo/core';
import {
  tokenTransferRefusalMessage,
  solTransferRefusalMessage,
} from '../transfer';

const SENDER = address('So11111111111111111111111111111111111111112');
const RECIPIENT = address('GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp');
const MINIMUM = lamports(890_880n);
const FEE = lamports(5000n);

function transferOf(amount: bigint): SolTransfer {
  return { destination: RECIPIENT, amount: lamports(amount) };
}

describe('solTransferRefusalMessage', () => {
  it('returnsNull_whenTheNetworkWouldAcceptTheTransfer', () => {
    expect(
      solTransferRefusalMessage(SENDER, transferOf(1n), {
        balance: lamports(1_000_000n),
      }),
    ).toBeNull();
  });

  it('saysNotEnoughSol_whenAmountAndFeeExceedBalance', () => {
    expect(
      solTransferRefusalMessage(SENDER, transferOf(1_000_000n), {
        balance: lamports(1_000_000n),
        fee: FEE,
      }),
    ).toBe('Not enough SOL for this amount and the network fee.');
  });

  it('asksToLeaveTheMinimumOrSendAll_whenSenderWouldKeepLessThanIt', () => {
    expect(
      solTransferRefusalMessage(
        SENDER,
        transferOf(10_000_000n - 5000n - 890_879n),
        {
          balance: lamports(10_000_000n),
          fee: FEE,
          rentExemptMinimum: MINIMUM,
        },
      ),
    ).toBe(
      'Leave at least 0.00089088 SOL in the account, or send all of it (0.009995 SOL).',
    );
  });

  it('asksForTheMinimum_whenRecipientIsEmptyAndAmountIsBelowIt', () => {
    expect(
      solTransferRefusalMessage(SENDER, transferOf(890_879n), {
        rentExemptMinimum: MINIMUM,
        recipient: {
          balance: lamports(0n),
          isWallet: true,
          isUnused: false,
        },
      }),
    ).toBe(
      "The recipient's account is empty: send at least 0.00089088 SOL to open it.",
    );
  });

  it('asksToLeaveTheMinimum_whenSenderSendsToItselfAndWouldKeepLessThanIt', () => {
    expect(
      solTransferRefusalMessage(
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
      solTransferRefusalMessage(SENDER, transferOf(1n), {
        rentExemptMinimum: MINIMUM,
        recipient: {
          balance: lamports(100_000n),
          isWallet: true,
          isUnused: false,
        },
      }),
    ).toBe(
      "The recipient's account holds less than 0.00089088 SOL: send at least 0.00079088 SOL.",
    );
  });
});

describe('tokenTransferRefusalMessage', () => {
  const holding: TokenHolding = {
    source: address(SENDER),
    mint: address('4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU'),
    decimals: 6,
    amount: 12_500_000n,
  };
  const transfer = { recipient: RECIPIENT, amount: 1n };
  const rent = lamports(2_039_280n);
  const newAccount = {
    isWallet: true,
    tokenAccount: RECIPIENT,
    hasTokenAccount: false,
    isUnused: false,
  };

  it('returnsNull_whenTheNetworkWouldAcceptTheTransfer', () => {
    expect(
      tokenTransferRefusalMessage(holding, transfer, {
        balance: lamports(10_000_000n),
        fee: FEE,
        recipient: newAccount,
        tokenAccountRent: rent,
      }),
    ).toBeNull();
  });

  it('namesTheCostAndMinimum_whenPayingLeavesTheSenderBelowTheMinimum', () => {
    expect(
      tokenTransferRefusalMessage(holding, transfer, {
        balance: lamports(FEE + rent + 1n),
        fee: FEE,
        rentExemptMinimum: MINIMUM,
        recipient: newAccount,
        tokenAccountRent: rent,
      }),
    ).toBe(
      'Paying 0.00204428 SOL for this send would leave less than 0.00089088 SOL in the account.',
    );
  });

  it('saysTheTokensWouldStay_whenTheRecipientsTokenAccountIsTheSource', () => {
    expect(
      tokenTransferRefusalMessage(
        holding,
        { recipient: address(SENDER), amount: 1n },
        {
          recipient: {
            isWallet: true,
            tokenAccount: holding.source,
            hasTokenAccount: true,
            isUnused: false,
          },
        },
      ),
    ).toBe('This is your own address: the tokens would stay where they are.');
  });
});
