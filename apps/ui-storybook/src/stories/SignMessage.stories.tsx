import type { Meta, StoryObj } from '@storybook/react-vite';
import { fireEvent, within } from 'storybook/test';
import { DEMO_WALLET_KEY } from '@repo/core/mocks/fake-wallet';
import { SectionCard } from '@repo/web/components/SectionCard/index.tsx';
import { SignMessage } from '@repo/web/features/sign/components/SignMessage/index.tsx';
import { useFakeWalletAccount, withFakeData } from '../with-fake-data';

// The first 16 bytes say it is an Ed25519 key; the last 32 are the key itself,
// here one that does not belong to the wallet's address.
const ANOTHER_SECRET_KEY = [
  ...DEMO_WALLET_KEY.secretKey.slice(0, 16),
  ...Array.from({ length: 32 }, () => 1),
];

function ConnectedSignMessage() {
  const account = useFakeWalletAccount();
  return account ? <SignMessage account={account} /> : null;
}

const meta = {
  title: 'Sign/SignMessage',
  component: SignMessage,
  // The docs page, the only kind Storybook lists when it runs with `--docs`.
  tags: ['autodocs'],
  // Docs pages skip `play` by default, which would leave every result out.
  parameters: { docs: { story: { autoplay: true } } },
  render: () => <ConnectedSignMessage />,
  decorators: [
    // The dashboard's card, at about its width there.
    (Story) => (
      <div className="max-w-lg">
        <SectionCard title="Sign a message">
          <Story />
        </SectionCard>
      </div>
    ),
  ],
} satisfies Meta<typeof SignMessage>;

export default meta;
// Without `typeof meta`, which would ask each story for the `account` that the
// connected wallet gives.
type Story = StoryObj;

// `fireEvent`, not `userEvent`, which also focuses the button and so scrolls
// the docs page down to it.
const pressSign: Story['play'] = async ({ canvasElement }) => {
  await fireEvent.click(
    await within(canvasElement).findByRole('button', { name: 'Sign' }),
  );
};

export const Verified: Story = {
  decorators: [withFakeData({ wallet: {} })],
  play: pressSign,
};

/** The wallet signed with a key that is not the account's. */
export const SignatureDoesNotMatch: Story = {
  decorators: [
    withFakeData({
      wallet: { key: { ...DEMO_WALLET_KEY, secretKey: ANOTHER_SECRET_KEY } },
    }),
  ],
  play: pressSign,
};

/** The user clicked Cancel in the wallet. */
export const RejectedByWallet: Story = {
  decorators: [withFakeData({ wallet: { refuseSign: true } })],
  play: pressSign,
};

export const WalletCannotSign: Story = {
  decorators: [withFakeData({ wallet: { canSignMessages: false } })],
};
