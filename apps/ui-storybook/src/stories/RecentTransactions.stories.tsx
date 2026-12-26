import type { Meta, StoryObj } from '@storybook/react-vite';
import { address, getBase58Decoder, signature } from '@solana/kit';
import type { Transfer } from '@repo/core';
import { SectionCard } from '@repo/web/components/SectionCard/index.tsx';
import { RecentTransactions } from '@repo/web/features/account/components/RecentTransactions/index.tsx';
import {
  FAKE_ACCOUNT,
  withFakeData,
  type FakeTransaction,
} from '../with-fake-data';

const HOUR = 60 * 60 * 1000;
const COUNTERPARTY = address('2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ij');
const USDC = address('4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU');
const UNKNOWN_MINT = address('Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB');

const sentSol: Transfer = {
  kind: 'sent',
  change: -4_100_000n,
  token: null,
  counterparty: COUNTERPARTY,
};
const receivedUsdc: Transfer = {
  kind: 'received',
  change: 12_500_000n,
  token: {
    mint: USDC,
    decimals: 6,
    info: { name: 'USD Coin', symbol: 'USDC', logo: 'usdc' },
  },
  counterparty: COUNTERPARTY,
};
const receivedUnknownToken: Transfer = {
  kind: 'received',
  change: 1_500_000_000_000n,
  token: { mint: UNKNOWN_MINT, decimals: 6 },
  counterparty: COUNTERPARTY,
};
// A failed transaction only costs its fee.
const onlyFee: Transfer = {
  kind: 'other',
  change: -5_000n,
  token: null,
  counterparty: null,
};

// The `index`-th newest transaction, with a signature of its own.
function row(
  index: number,
  facts: Pick<FakeTransaction, 'transfer'> & { failed?: boolean },
): FakeTransaction {
  return {
    signature: signature(
      getBase58Decoder().decode(new Uint8Array(64).fill(index + 1)),
    ),
    time: Date.now() - (index + 1) * 7 * HOUR,
    failed: false,
    ...facts,
  };
}

const meta = {
  title: 'Account/RecentTransactions',
  component: RecentTransactions,
  // The docs page, the only kind Storybook lists when it runs with `--docs`.
  tags: ['autodocs'],
  args: { address: FAKE_ACCOUNT },
  decorators: [
    // The dashboard's card, at about its width there.
    (Story) => (
      <div className="max-w-lg">
        <SectionCard title="Recent transactions">
          <Story />
        </SectionCard>
      </div>
    ),
  ],
} satisfies Meta<typeof RecentTransactions>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every kind of row; the last one's details never finish loading. */
export const EveryRow: Story = {
  decorators: [
    withFakeData({
      transactions: [
        row(0, { transfer: receivedUsdc }),
        row(1, { transfer: sentSol }),
        row(2, { transfer: receivedUnknownToken }),
        row(3, { transfer: onlyFee, failed: true }),
        row(4, {}),
      ],
    }),
  ],
};

/** The list loaded, but the RPC refused the details of the last two rows. */
export const DetailsUnavailable: Story = {
  decorators: [
    withFakeData({
      transactions: [row(0, { transfer: sentSol }), row(1, {}), row(2, {})],
      rpc: 'refuses',
    }),
  ],
};

export const Empty: Story = {
  decorators: [withFakeData({ transactions: [] })],
};
