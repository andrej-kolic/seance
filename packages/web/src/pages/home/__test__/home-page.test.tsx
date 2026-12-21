// First: it sets up the mocked RPC, which must start before Kit loads.
import {
  addFakeWallet,
  connect,
  CONNECT_BUTTON,
  disconnect,
  removeFakeWallet,
  setUpWalletPage,
  walletKey,
} from '../../../../test/wallet-page-setup';
import { RPC_URLS, server } from '../../../../test/rpc-server';
import { fireEvent, screen, within } from '@testing-library/react';
import { getBase58Decoder } from '@solana/kit';
import { http } from 'msw';
import {
  failRpcMethod,
  resetBalances,
  resetTokens,
  resetTransactions,
} from '@repo/core/mocks/handlers';
import { renderAt } from '../../../app/__test__/render-at';
import { networkStore } from '../../../lib/wallet/network';
import solLogo from '../../../features/account/token-logos/sol.svg';
import usdcLogo from '../../../features/account/token-logos/usdc.svg';

setUpWalletPage();

const SIGNATURE_A =
  '5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW';

// 64 zero bytes in base58: a valid signature.
const SIGNATURE_C = '1'.repeat(64);
const COUNTERPARTY = 'GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp';

const USDC_MINT = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';
const OTHER_MINT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB';

async function pickNetwork(network: string) {
  fireEvent.change(await screen.findByRole('combobox', { name: 'Network' }), {
    target: { value: network },
  });
}

describe('/ dashboard', () => {
  // Tests run on real network addresses, served by MSW.
  it('linksToTheDemoSite_whenNoWalletIsConnectedOnARealNetwork', async () => {
    renderAt('/');

    const page = within(await screen.findByTestId('home-page'));

    expect(
      await page.findByRole('link', {
        name: 'Try the demo with a built-in wallet and fake data',
      }),
    ).toHaveAttribute('href', 'https://seance-dev.andrejkolic.com');
    expect(page.queryByText(/Fake data/)).toBeNull();
  });

  it('saysItStartsOnDevnetAndLinksToArchitectureAndSource_whenNoWalletIsConnected', async () => {
    renderAt('/');

    const page = within(await screen.findByTestId('home-page'));

    expect(
      await page.findByText(
        /It starts on devnet, where SOL is free test money\./,
      ),
    ).toBeInTheDocument();
    expect(page.getByRole('link', { name: 'Architecture' })).toHaveAttribute(
      'href',
      '/docs/architecture',
    );
    expect(
      page.getByRole('link', { name: 'Source on GitHub' }),
    ).toHaveAttribute('href', 'https://github.com/andrej-kolic/seance');
  });

  it('showsConnectButtonsInPlaceOfSendAndSignAndSaysWhatTheListsWillShow_whenNoWalletIsConnected', async () => {
    addFakeWallet();
    renderAt('/');

    const page = within(await screen.findByTestId('home-page'));
    const balance = within(
      await page.findByRole('region', { name: 'Balance' }),
    );

    expect(
      balance.getByRole('button', { name: 'Connect wallet' }),
    ).toBeEnabled();
    expect(balance.getByText('Not connected')).toBeInTheDocument();
    const send = within(page.getByRole('region', { name: 'Send' }));
    const sign = within(page.getByRole('region', { name: 'Sign a message' }));
    expect(send.getByRole('button', { name: 'Connect wallet' })).toBeEnabled();
    expect(sign.getByRole('button', { name: 'Connect wallet' })).toBeEnabled();
    expect(
      send.queryByRole('button', { name: 'Send' }),
    ).not.toBeInTheDocument();
    expect(
      sign.queryByRole('button', { name: 'Sign' }),
    ).not.toBeInTheDocument();
    expect(
      within(page.getByRole('region', { name: 'Tokens' })).getByText(
        'Connect a wallet to see its tokens.',
      ),
    ).toBeInTheDocument();
    expect(
      within(
        page.getByRole('region', { name: 'Recent transactions' }),
      ).getByText('Connect a wallet to see its transactions.'),
    ).toBeInTheDocument();
  });

  it('showsTheConnectedSections_whenConnectingFromTheSendFormsButton', async () => {
    addFakeWallet();
    renderAt('/');
    const page = within(await screen.findByTestId('home-page'));

    const send = within(await page.findByRole('region', { name: 'Send' }));

    fireEvent.click(send.getByRole('button', { name: 'Connect wallet' }));
    fireEvent.click(await screen.findByRole('button', CONNECT_BUTTON));

    expect(await page.findByText('1.5 SOL (devnet)')).toBeInTheDocument();
    expect(page.getByRole('button', { name: 'Send' })).toBeInTheDocument();
  });

  it('opensTheDashboard_whenASavedLinkPointsToTheOldWalletPage', async () => {
    const router = renderAt('/wallet');

    expect(await screen.findByTestId('home-page')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('showsTheConnectedSections_whenConnectingFromTheBalanceCardsButton', async () => {
    addFakeWallet();
    renderAt('/');
    const page = within(await screen.findByTestId('home-page'));
    const balance = within(
      await page.findByRole('region', { name: 'Balance' }),
    );

    fireEvent.click(balance.getByRole('button', { name: 'Connect wallet' }));
    fireEvent.click(await screen.findByRole('button', CONNECT_BUTTON));

    expect(await page.findByText('1.5 SOL (devnet)')).toBeInTheDocument();
  });

  it('dropsTheHeadersDisconnectError_whenConnectingFromTheBalanceCardsButton', async () => {
    addFakeWallet({ refuseDisconnect: true });
    renderAt('/');
    await connect();
    await disconnect();
    await screen.findByText(/^Could not disconnect/);
    const page = within(screen.getByTestId('home-page'));
    const balance = within(
      await page.findByRole('region', { name: 'Balance' }),
    );

    fireEvent.click(balance.getByRole('button', { name: 'Connect wallet' }));
    fireEvent.click(await screen.findByRole('button', CONNECT_BUTTON));
    await page.findByText('1.5 SOL (devnet)');
    // The wallet goes away, so the header shows its Connect button again.
    removeFakeWallet();

    await page.findByText('Not connected');
    expect(screen.queryByText(/^Could not disconnect/)).not.toBeInTheDocument();
  });

  it('showsAddressAndBalance_whenWalletConnects', async () => {
    addFakeWallet();
    renderAt('/');

    await connect();

    expect(await screen.findByText(walletKey().address)).toBeInTheDocument();
    expect(await screen.findByText('1.5 SOL (devnet)')).toBeInTheDocument();
  });

  it('linksToTheFaucetForThePickedNetwork_withTheAddressFilledIn', async () => {
    addFakeWallet();
    renderAt('/');
    await connect();
    const { address } = walletKey();

    expect(
      await screen.findByRole('link', { name: 'Get devnet SOL' }),
    ).toHaveAttribute(
      'href',
      `https://faucet.solana.com/?walletAddress=${address}&cluster=devnet`,
    );

    await pickNetwork('testnet');

    expect(
      await screen.findByRole('link', { name: 'Get testnet SOL' }),
    ).toHaveAttribute(
      'href',
      `https://faucet.solana.com/?walletAddress=${address}&cluster=testnet`,
    );
  });

  it('keepsTheFaucetLink_whenTheBalanceFailsToLoad', async () => {
    server.use(failRpcMethod(RPC_URLS.devnet, 'getBalance'));
    addFakeWallet();
    renderAt('/');
    await connect();

    expect(
      await screen.findByText(/Could not load the balance/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Get devnet SOL' }),
    ).toBeInTheDocument();
  });

  it('showsBalance_whenTryAgainClickedAfterFailedLoad', async () => {
    server.use(failRpcMethod(RPC_URLS.devnet, 'getBalance', { once: true }));
    addFakeWallet();
    renderAt('/');
    await connect();

    const error = await screen.findByRole('alert');
    expect(error).toHaveTextContent(
      'Could not load the balance: HTTP error (500): Internal Server Error',
    );
    // the rest of the page stays
    expect(screen.getByText(walletKey().address)).toBeInTheDocument();
    fireEvent.click(within(error).getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('1.5 SOL (devnet)')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('showsOtherNetworksBalance_whenSwitchingAwayFromFailedNetwork', async () => {
    server.use(failRpcMethod(RPC_URLS.devnet, 'getBalance'));
    addFakeWallet();
    renderAt('/');
    await connect();
    await screen.findByRole('alert');

    await pickNetwork('testnet');

    expect(await screen.findByText('1.5 SOL (testnet)')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('showsBalanceOnPickedNetwork_whenNetworkChanges', async () => {
    resetBalances(
      { [walletKey().address]: 2_250_000_000n },
      { testnet: { [walletKey().address]: 750_000_000n } },
    );
    addFakeWallet();
    renderAt('/');
    await connect();
    expect(await screen.findByText('2.25 SOL (devnet)')).toBeInTheDocument();

    await pickNetwork('testnet');

    expect(await screen.findByText('0.75 SOL (testnet)')).toBeInTheDocument();
    expect(screen.getByText(walletKey().address)).toBeInTheDocument();
    expect(networkStore.getState().network).toBe('testnet');
  });

  it('listsRecentTransfersWithDirectionAmountAndExplorerLinks_whenWalletConnects', async () => {
    resetTransactions({
      [walletKey().address]: [
        {
          signature: SIGNATURE_A,
          blockTime: 1_764_756_000,
          transfer: {
            direction: 'sent',
            amount: 4_100_000n,
            counterparty: COUNTERPARTY,
          },
        },
        {
          signature: SIGNATURE_C,
          blockTime: null,
          failed: true,
          transfer: {
            direction: 'sent',
            amount: 1n,
            counterparty: COUNTERPARTY,
          },
        },
      ],
    });
    addFakeWallet();
    renderAt('/');

    await connect();

    const list = await screen.findByRole('region', {
      name: 'Recent transactions',
    });
    // Wait past the skeleton rows, which show while the list loads.
    const link = await within(list).findByRole('link', {
      name: 'To GDDM…RzMp',
    });
    const rows = within(list).getAllByRole('row');
    expect(rows).toHaveLength(2);
    const [first, second] = rows;
    if (!first || !second) throw new Error('Expected two rows');
    expect(link).toHaveAttribute(
      'href',
      `https://explorer.solana.com/tx/${SIGNATURE_A}?cluster=devnet`,
    );
    expect(within(first).getByTitle('-0.0041 SOL')).toHaveClass('text-coral');
    expect(first.querySelector('img')).toHaveAttribute('src', solLogo);
    expect(first.querySelector('time')).toHaveAttribute(
      'datetime',
      '2025-12-03T10:00:00.000Z',
    );
    expect(first).not.toHaveTextContent('failed');
    expect(
      await within(second).findByTitle('-0.000005 SOL'),
    ).toBeInTheDocument();
    expect(second).toHaveTextContent('Transaction');
    expect(second).toHaveTextContent('failed');
    expect(second).toHaveTextContent('unknown');
  });

  it('showsATealAmountWithTheTokenSymbol_whenTheAccountReceivedATokenOnlyItsTokenAccountLists', async () => {
    resetTransactions({
      [walletKey().address]: [
        {
          signature: SIGNATURE_A,
          blockTime: 1_764_756_000,
          transfer: {
            direction: 'received',
            amount: 12_500_000n,
            counterparty: COUNTERPARTY,
            token: { mint: USDC_MINT, decimals: 6 },
          },
        },
      ],
    });
    addFakeWallet();
    renderAt('/');

    await connect();

    const list = await screen.findByRole('region', {
      name: 'Recent transactions',
    });
    expect(
      await within(list).findByRole('link', {
        name: 'From GDDM…RzMp',
      }),
    ).toBeInTheDocument();
    expect(within(list).getByTitle('+12.5 USDC')).toHaveClass('text-primary');
  });

  it('opensTheTransactionsPage_whenViewAllIsClicked', async () => {
    addFakeWallet();
    const router = renderAt('/');
    await connect();

    const transactions = within(
      await screen.findByRole('region', { name: 'Recent transactions' }),
    );
    fireEvent.click(
      transactions.getByRole('link', { name: 'View all transactions' }),
    );

    expect(await screen.findByTestId('transactions-page')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/transactions');
  });

  it('saysNoTransactionsYet_whenAccountHasNone', async () => {
    resetTransactions({ [walletKey().address]: [] });
    addFakeWallet();
    renderAt('/');

    await connect();

    expect(await screen.findByText('No transactions yet.')).toBeInTheDocument();
  });

  it('listsPickedNetworksTransactions_whenNetworkChanges', async () => {
    resetTransactions(
      { [walletKey().address]: [] },
      {
        testnet: {
          [walletKey().address]: [{ signature: SIGNATURE_A, blockTime: null }],
        },
      },
    );
    addFakeWallet();
    renderAt('/');
    await connect();
    await screen.findByText('No transactions yet.');

    await pickNetwork('testnet');

    expect(await screen.findByTitle(SIGNATURE_A)).toHaveAttribute(
      'href',
      `https://explorer.solana.com/tx/${SIGNATURE_A}?cluster=testnet`,
    );
  });

  it('keepsBalanceAndShowsTransactionsAfterTryAgain_whenTransactionsFailToLoad', async () => {
    server.use(
      failRpcMethod(RPC_URLS.devnet, 'getSignaturesForAddress', { once: true }),
    );
    resetTransactions({ [walletKey().address]: [] });
    addFakeWallet();
    renderAt('/');
    await connect();

    const error = await screen.findByRole('alert');
    expect(error).toHaveTextContent(
      'Could not load the transactions: HTTP error (500): Internal Server Error',
    );
    expect(await screen.findByText('1.5 SOL (devnet)')).toBeInTheDocument();
    fireEvent.click(within(error).getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('No transactions yet.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('listsTokensByNameOrMintWithExplorerLinksAndAmounts_whenWalletConnects', async () => {
    resetTokens({
      [walletKey().address]: [
        { mint: OTHER_MINT, amount: 0n, decimals: 9 },
        { mint: USDC_MINT, amount: 12_500_000n, decimals: 6 },
      ],
    });
    addFakeWallet();
    renderAt('/');

    await connect();

    const list = await screen.findByRole('region', { name: 'Tokens' });
    const table = await within(list).findByRole('table', { busy: false });
    const rows = within(table).getAllByRole('row');
    // The unknown token's logo is the letter E, the first of its mint.
    expect(rows.map((row) => row.textContent)).toEqual([
      'USD Coin12.5 USDC',
      'EEs9v…wNYB0',
    ]);
    const usdcLink = within(list).getByRole('link', { name: 'USD Coin' });
    expect(usdcLink).toHaveAttribute(
      'href',
      `https://explorer.solana.com/address/${USDC_MINT}?cluster=devnet`,
    );
    expect(usdcLink).toHaveAttribute('title', USDC_MINT);
    expect(list.querySelector('img')).toHaveAttribute('src', usdcLogo);
    expect(
      within(list).getByRole('link', { name: 'Es9v…wNYB' }),
    ).toHaveAttribute('title', OTHER_MINT);
  });

  it('showsTheFirst5TokensAndViewAllOpensEvery6_whenTheAccountHolds6', async () => {
    resetTokens({
      [walletKey().address]: Array.from({ length: 6 }, (_, index) => ({
        mint: getBase58Decoder().decode(new Uint8Array(32).fill(index + 1)),
        amount: 1n,
        decimals: 0,
      })),
    });
    addFakeWallet();
    renderAt('/');
    await connect();
    const tokens = within(
      await screen.findByRole('region', { name: 'Tokens' }),
    );

    const card = await tokens.findByRole('table', { busy: false });
    expect(within(card).getAllByRole('row')).toHaveLength(5);
    fireEvent.click(tokens.getByRole('link', { name: 'View all tokens' }));

    const page = within(await screen.findByTestId('tokens-page'));
    const table = await page.findByRole('table', { busy: false });
    const [, body] = within(table).getAllByRole('rowgroup');
    if (!body) throw new Error('Expected a table body');
    expect(within(body).getAllByRole('row')).toHaveLength(6);
  });

  it('shows5GreyRowsInTheTokensCard_whileTheTokensLoad', async () => {
    server.use(
      http.post(RPC_URLS.devnet, async ({ request }) => {
        const body: unknown = await request.clone().json();
        if (typeof body !== 'object' || body === null) return undefined;
        if (!('method' in body) || body.method !== 'getTokenAccountsByOwner')
          return undefined;
        return new Promise<never>(() => {});
      }),
    );
    addFakeWallet();
    renderAt('/');
    await connect();
    const tokens = within(
      await screen.findByRole('region', { name: 'Tokens' }),
    );

    const table = await tokens.findByRole('table', {
      name: 'Loading tokens',
      busy: true,
    });

    expect(within(table).getAllByRole('row')).toHaveLength(5);
  });

  it('saysNoSplTokensYet_whenAccountHasNone', async () => {
    resetTokens({ [walletKey().address]: [] });
    addFakeWallet();
    renderAt('/');

    await connect();

    expect(await screen.findByText('No SPL tokens yet.')).toBeInTheDocument();
  });

  it('keepsBalanceAndShowsTokensAfterTryAgain_whenTokensFailToLoad', async () => {
    server.use(
      failRpcMethod(RPC_URLS.devnet, 'getTokenAccountsByOwner', { once: true }),
    );
    resetTokens({ [walletKey().address]: [] });
    addFakeWallet();
    renderAt('/');
    await connect();
    // The transactions read the token accounts from the same load, so they
    // fail with it.
    const tokens = within(
      await screen.findByRole('region', { name: 'Tokens' }),
    );

    const error = await tokens.findByRole('alert');
    expect(error).toHaveTextContent(
      'Could not load the tokens: HTTP error (500): Internal Server Error',
    );
    expect(await screen.findByText('1.5 SOL (devnet)')).toBeInTheDocument();
    fireEvent.click(within(error).getByRole('button', { name: 'Try again' }));

    expect(await tokens.findByText('No SPL tokens yet.')).toBeInTheDocument();
    expect(tokens.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('listsDevnetAndTestnet_whenBuildHasNoMainnetAddress', async () => {
    renderAt('/');

    const picker = await screen.findByRole('combobox', { name: 'Network' });

    expect(
      within(picker)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Devnet', 'Testnet']);
  });

  it('usesDevnet_whenSavedNetworkHasNoAddressInThisBuild', async () => {
    networkStore.getState().setNetwork('mainnet');
    addFakeWallet();
    renderAt('/');

    expect(
      await screen.findByRole('combobox', { name: 'Network' }),
    ).toHaveValue('devnet');
    await connect();
    expect(await screen.findByText('1.5 SOL (devnet)')).toBeInTheDocument();
  });
});
