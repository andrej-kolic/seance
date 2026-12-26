import type { Meta, StoryObj } from '@storybook/react-vite';
import { getAddressDecoder } from '@solana/kit';
import type { Nft } from '@repo/core';
import { NftCard } from '@repo/web/features/nfts/components/NftCard/index.tsx';
import { NFT_GRID_CLASS } from '@repo/web/features/nfts/nft-grid.ts';
import { withFakeData } from '../with-fake-data';

// Drawn here, so the story loads nothing from the network.
const IMAGE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#0e7490"/><circle cx="5" cy="5" r="3" fill="#fde68a"/></svg>',
)}`;

const goose: Nft = {
  id: getAddressDecoder().decode(new Uint8Array(32).fill(1)),
  name: 'Saga Goose #292',
  image: IMAGE,
  collection: 'Saga Geese',
  compressed: true,
  likelySpam: false,
};

const meta = {
  title: 'Nfts/NftCard',
  component: NftCard,
  // The docs page, the only kind Storybook lists when it runs with `--docs`.
  tags: ['autodocs'],
  args: { nft: goose },
  decorators: [
    (Story) => (
      <ul className={NFT_GRID_CLASS}>
        <Story />
      </ul>
    ),
    withFakeData({}),
  ],
} satisfies Meta<typeof NftCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Side by side, as in the gallery, where every card is as tall. */
export const EveryCard: Story = {
  render: () => (
    <>
      <NftCard nft={goose} />
      <NftCard nft={{ ...goose, image: null }} />
      <NftCard
        nft={{ ...goose, name: 'Claim 5000 USDC now', likelySpam: true }}
      />
      <NftCard
        nft={{
          ...goose,
          name: 'Claim your airdrop',
          image: null,
          likelySpam: true,
        }}
      />
      <NftCard nft={{ ...goose, name: '' }} />
      <NftCard nft={{ ...goose, collection: null }} />
      <NftCard
        nft={{
          ...goose,
          name: 'The Goose That Crossed the Whole Saga and Came Back',
          collection: 'Geese That Have Very Long Collection Names',
        }}
      />
    </>
  ),
};
