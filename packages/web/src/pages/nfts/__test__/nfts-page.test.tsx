// First: it sets up the mocked RPC, which must start before Kit loads.
import {
  addFakeWallet,
  connect,
  setUpWalletPage,
  walletKey,
} from '../../../../test/wallet-page-setup';
import { server } from '../../../../test/rpc-server';
import { fireEvent, screen, within } from '@testing-library/react';
import { failRpcMethod, resetNfts } from '@repo/core/mocks/handlers';
import { renderAt } from '../../../app/__test__/render-at';
import { rpcUrls } from '../../../config/rpc';

setUpWalletPage();

async function openConnected() {
  addFakeWallet();
  renderAt('/nfts');
  await connect();
}

function cardNames() {
  const grid = screen.getByRole('list');
  return within(grid)
    .getAllByRole('link')
    .map((link) => link.textContent);
}

describe('/nfts', () => {
  it('asksToConnect_whenNoWalletIsConnected', async () => {
    renderAt('/nfts');

    expect(
      await screen.findByText(/Connect a wallet with the Connect button/),
    ).toBeInTheDocument();
  });

  it('showsTheNfts_withLikelySpamHidden', async () => {
    await openConnected();

    expect(await screen.findByText('Séance Ghost #1')).toBeInTheDocument();
    expect(cardNames()).toEqual([
      'Séance Ghost #1',
      'Séance Ghost #2',
      'Candle',
    ]);
    expect(
      screen.getByRole('checkbox', {
        name: 'Show hidden (1 likely spam on this page)',
      }),
    ).not.toBeChecked();
  });

  it('showsTheSpam_markedAsSuch_whenShowHiddenIsTicked', async () => {
    await openConnected();

    fireEvent.click(
      await screen.findByRole('checkbox', { name: /Show hidden/ }),
    );

    expect(cardNames()).toContain('Airdrop Pass');
    expect(screen.getByText('Likely spam')).toBeInTheDocument();
  });

  it('showsTheImage_orNoImageWhenNoneIsSafeToLoad', async () => {
    await openConnected();

    const ghost = (await screen.findByText('Séance Ghost #1')).closest('li');
    const candle = screen.getByText('Candle').closest('li');

    expect(ghost?.querySelector('img')?.getAttribute('src')).toMatch(
      /^data:image\/svg\+xml,/,
    );
    expect(candle).toHaveTextContent('No image');
    expect(candle?.querySelector('img')).toBeNull();
  });

  it('turnsToTheNextAndPreviousPage', async () => {
    resetNfts({
      [walletKey().address]: Array.from({ length: 13 }, (_, i) => ({
        name: `Goose #${i}`,
      })),
    });
    await openConnected();
    expect(await screen.findByText('Goose #0')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText('Goose #12')).toBeInTheDocument();
    expect(screen.getByText('Page 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));

    expect(await screen.findByText('Goose #0')).toBeInTheDocument();
  });

  it('saysNoMoreNfts_whenThePageAfterAFullOneIsEmpty', async () => {
    resetNfts({
      [walletKey().address]: Array.from({ length: 12 }, (_, i) => ({
        name: `Goose #${i}`,
      })),
    });
    await openConnected();
    await screen.findByText('Goose #0');

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText('No more NFTs.')).toBeInTheDocument();
    expect(
      screen.queryByText('Every NFT on this page is hidden as likely spam.'),
    ).not.toBeInTheDocument();
  });

  it('saysSo_whenTheAccountHasNoNfts', async () => {
    resetNfts({ [walletKey().address]: [] });
    await openConnected();

    expect(await screen.findByText('No NFTs yet.')).toBeInTheDocument();
  });

  it('saysSo_whenEveryNftOnThePageIsHidden', async () => {
    resetNfts({ [walletKey().address]: [{ name: 'Claim You BOME' }] });
    await openConnected();

    expect(
      await screen.findByText(
        'Every NFT on this page is hidden as likely spam.',
      ),
    ).toBeInTheDocument();
  });

  it('asksForDevnetOrMainnet_onTestnet', async () => {
    await openConnected();
    await screen.findByText('Séance Ghost #1');

    fireEvent.change(screen.getByRole('combobox', { name: 'Network' }), {
      target: { value: 'testnet' },
    });

    expect(
      await screen.findByText('Switch to devnet or mainnet to see NFTs.'),
    ).toBeInTheDocument();
  });

  it('showsTheError_whenTheNftsFailToLoad', async () => {
    server.use(failRpcMethod(rpcUrls.devnet, 'getAssetsByOwner'));
    await openConnected();

    expect(
      await screen.findByText(/Could not load the NFTs/),
    ).toBeInTheDocument();
  });
});
