import type { Meta, StoryObj } from '@storybook/react-vite';
import { address, getAddressDecoder } from '@solana/kit';
import type { TokenHolding } from '@repo/core';
import { TokenTable } from '@repo/web/features/account/components/TokenTable/index.tsx';
import { useFakeWalletAccount, withFakeData } from '../with-fake-data';

const USDC = address('4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU');

const fakeAddress = (byte: number) =>
  getAddressDecoder().decode(new Uint8Array(32).fill(byte));

// The `index`-th row; a token the app doesn't know, unless `facts` name it.
function holding(
  index: number,
  facts: Pick<TokenHolding, 'amount' | 'decimals'> & Partial<TokenHolding>,
): TokenHolding {
  return {
    source: fakeAddress(index + 1),
    mint: fakeAddress(index + 101),
    ...facts,
  };
}

function ConnectedTokenTable() {
  const account = useFakeWalletAccount();
  return account ? <TokenTable account={account} /> : null;
}

const meta = {
  title: 'Account/TokenTable',
  component: TokenTable,
  // The docs page, the only kind Storybook lists when it runs with `--docs`.
  tags: ['autodocs'],
  render: () => <ConnectedTokenTable />,
  decorators: [
    // The width of the `/tokens` page, and its background: the docs page stays
    // dark in the light theme, which would hide the table's dark text.
    (Story) => (
      <div className="max-w-2xl bg-background p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TokenTable>;

export default meta;
// Without `typeof meta`, which would ask each story for the `account` that the
// connected wallet gives.
type Story = StoryObj;

/**
 * A token with a logo, one the app has no logo for, then unknown ones: none
 * left, the smallest amount and the largest a token account can hold.
 */
export const EveryRow: Story = {
  decorators: [
    withFakeData({
      wallet: {},
      tokens: [
        holding(0, {
          mint: USDC,
          amount: 12_500_000n,
          decimals: 6,
          info: { name: 'USD Coin', symbol: 'USDC', logo: 'usdc' },
        }),
        holding(1, {
          amount: 250_000_000n,
          decimals: 9,
          info: { name: 'Wrapped Ether', symbol: 'WETH' },
        }),
        holding(2, { amount: 0n, decimals: 6 }),
        holding(3, { amount: 1n, decimals: 9 }),
        holding(4, { amount: 2n ** 64n - 1n, decimals: 2 }),
      ],
    }),
  ],
};

export const Empty: Story = {
  decorators: [withFakeData({ wallet: {}, tokens: [] })],
};
