// First: it sets up the mocked RPC, which must start before Kit loads.
import {
  addFakeWallet,
  connect,
  setUpWalletPage,
  walletKey,
} from '../../../../test/wallet-page-setup';
import { RPC_URLS, server } from '../../../../test/rpc-server';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http } from 'msw';
import { failRpcMethod, resetNfts } from '@repo/core/mocks/handlers';
import { renderAt } from '../../../app/__test__/render-at';

setUpWalletPage();

// Leaves every later `getAssetsByOwner` unanswered, so its page stays loading.
function holdNfts() {
  server.use(
    http.post(RPC_URLS.devnet, async ({ request }) => {
      const body: unknown = await request.clone().json();
      if (typeof body !== 'object' || body === null) return undefined;
      if (!('method' in body) || body.method !== 'getAssetsByOwner')
        return undefined;
      return new Promise<never>(() => {});
    }),
  );
}

async function openConnected() {
  addFakeWallet();
  renderAt('/nfts');
  await connect();
}

// `count` NFTs named "Goose #0", "Goose #1" and so on.
function geese(count: number) {
  return Array.from({ length: count }, (_, i) => ({ name: `Goose #${i}` }));
}

function cardNames() {
  const grid = screen.getByRole('list', { name: 'NFTs' });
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
    expect(cardNames().slice(0, 4)).toEqual([
      'Séance Ghost #1',
      'Séance Ghost #2',
      'Candle',
      'Séance Ghost #3',
    ]);
    expect(cardNames()).not.toContain('Airdrop Pass');
    expect(
      screen.getByRole('checkbox', { name: 'Show hidden (1 likely spam)' }),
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

  it('shows12GreyCards_whileTheFirstNftsLoad', async () => {
    holdNfts();
    await openConnected();

    const grid = await screen.findByRole('list', {
      name: 'Loading NFTs',
      busy: true,
    });

    expect(grid.querySelectorAll('li')).toHaveLength(12);
  });

  it('adds12GreyCards_belowTheNfts_whileMoreLoad', async () => {
    resetNfts({ [walletKey().address]: geese(25) });
    await openConnected();
    await screen.findByText('Goose #0');
    holdNfts();

    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));

    const grid = await screen.findByRole('list', { name: 'NFTs', busy: true });
    expect(grid.querySelectorAll('li')).toHaveLength(24 + 12);
    expect(screen.getByRole('button', { name: 'Loading…' })).toBeDisabled();
  });

  it('loadsMore_belowTheNftsAlreadyShown', async () => {
    resetNfts({ [walletKey().address]: geese(25) });
    await openConnected();
    expect(await screen.findByText('Goose #0')).toBeInTheDocument();
    expect(screen.queryByText('Goose #24')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));

    expect(await screen.findByText('Goose #24')).toBeInTheDocument();
    expect(cardNames()).toHaveLength(25);
    expect(
      screen.queryByRole('button', { name: 'Load more' }),
    ).not.toBeInTheDocument();
  });

  it('dropsLoadMore_whenThePageAfterAFullOneIsEmpty', async () => {
    resetNfts({ [walletKey().address]: geese(24) });
    await openConnected();
    await screen.findByText('Goose #0');

    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));

    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: /Load more|Loading/ }),
      ).not.toBeInTheDocument(),
    );
    expect(cardNames()).toHaveLength(24);
  });

  it('countsTheSpamOfEveryLoadedPage', async () => {
    resetNfts({
      [walletKey().address]: [...geese(24), { name: 'Claim You BOME' }],
    });
    await openConnected();
    expect(
      await screen.findByRole('checkbox', {
        name: 'Show hidden (0 likely spam)',
      }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));

    expect(
      await screen.findByRole('checkbox', {
        name: 'Show hidden (1 likely spam)',
      }),
    ).toBeInTheDocument();
  });

  it('showsTheError_whenLoadingMoreFails', async () => {
    resetNfts({ [walletKey().address]: geese(25) });
    await openConnected();
    await screen.findByText('Goose #0');
    server.use(failRpcMethod(RPC_URLS.devnet, 'getAssetsByOwner'));

    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load more NFTs.',
    );
    expect(screen.getByText('Goose #0')).toBeInTheDocument();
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
        'Every NFT loaded so far is hidden as likely spam.',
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
    server.use(failRpcMethod(RPC_URLS.devnet, 'getAssetsByOwner'));
    await openConnected();

    expect(
      await screen.findByText(/Could not load the NFTs/),
    ).toBeInTheDocument();
  });
});
