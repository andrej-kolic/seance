import type { Meta, StoryObj } from '@storybook/react-vite';
import { address } from '@solana/kit';
import { expect, fireEvent, waitFor, within } from 'storybook/test';
import { SectionCard } from '@repo/web/components/SectionCard/index.tsx';
import { Send } from '@repo/web/features/transfer/components/Send/index.tsx';
import { SendSol } from '@repo/web/features/transfer/components/SendSol/index.tsx';
import { useFakeWalletAccount, withFakeData } from '../with-fake-data';

const RECIPIENT = address('2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ij');

// Inside `Send`, which gives the form its asset picker and starts on SOL.
function ConnectedSend() {
  const account = useFakeWalletAccount();
  return account ? <Send account={account} /> : null;
}

const meta = {
  title: 'Transfer/SendSol',
  component: SendSol,
  // The docs page, the only kind Storybook lists when it runs with `--docs`.
  tags: ['autodocs'],
  // Docs pages skip `play` by default, which would leave every form empty.
  parameters: { docs: { story: { autoplay: true } } },
  render: () => <ConnectedSend />,
  decorators: [
    // The dashboard's card, at about its width there.
    (Story) => (
      <div className="max-w-lg">
        <SectionCard title="Send">
          <Story />
        </SectionCard>
      </div>
    ),
  ],
} satisfies Meta<typeof SendSol>;

export default meta;
// Without `typeof meta`, which would ask each story for the props that
// `ConnectedSend` gives.
type Story = StoryObj;

// `fireEvent`, not `userEvent`, which also focuses each field and so scrolls
// the docs page down to it.
async function fillForm(canvasElement: HTMLElement, amount: string) {
  const canvas = within(canvasElement);
  await fireEvent.change(await canvas.findByLabelText('Recipient address'), {
    target: { value: RECIPIENT },
  });
  await fireEvent.change(canvas.getByLabelText('Amount in SOL'), {
    target: { value: amount },
  });
}

const fillAndSend: Story['play'] = async ({ canvasElement }) => {
  // Little, because every view of a story spends from the same 1.5 SOL until
  // the browser reloads.
  await fillForm(canvasElement, '0.001');
  const send = within(canvasElement).getByRole('button', { name: 'Send' });
  // Disabled until the recipient check, which waits for a pause in typing.
  await waitFor(() => expect(send).toBeEnabled(), { timeout: 5000 });
  await fireEvent.click(send);
};

/** The RPC has not answered yet, so Send waits. */
export const CheckingRecipient: Story = {
  decorators: [withFakeData({ wallet: {} })],
  play: ({ canvasElement }) => fillForm(canvasElement, '0.1'),
};

/** Send stays disabled until the user ticks the box. */
export const UnusedAddress: Story = {
  decorators: [
    withFakeData({ wallet: {}, rpc: 'answers', unusedRecipient: RECIPIENT }),
  ],
  play: ({ canvasElement }) => fillForm(canvasElement, '0.1'),
};

/** The account holds 1.5 SOL, less than the amount. */
export const Refused: Story = {
  decorators: [withFakeData({ wallet: {}, rpc: 'answers' })],
  play: ({ canvasElement }) => fillForm(canvasElement, '2'),
};

/** The network took the send and has not confirmed it yet. */
export const Sending: Story = {
  decorators: [
    withFakeData({
      wallet: {},
      rpc: 'answers',
      confirmation: 'never answers',
    }),
  ],
  play: fillAndSend,
};

export const Sent: Story = {
  decorators: [withFakeData({ wallet: {}, rpc: 'answers' })],
  play: fillAndSend,
};

/** The network took the send, but the wait for its confirmation failed. */
export const MayStillLand: Story = {
  decorators: [
    withFakeData({ wallet: {}, rpc: 'answers', confirmation: 'refuses' }),
  ],
  play: fillAndSend,
};
