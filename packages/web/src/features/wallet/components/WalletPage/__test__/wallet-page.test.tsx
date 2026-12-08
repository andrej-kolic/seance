// First: it sets up the mocked RPC, which must start before Kit loads.
import {
  addFakeWallet,
  connect,
  CONNECT,
  removeFakeWallet,
  setUpWalletPage,
  walletKey,
} from '../../../__test__/wallet-page-setup';
import { server } from '../../../../../../test/rpc-server';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import {
  FAKE_WALLET_NAME,
  installFakeWallet,
} from '@repo/core/mocks/fake-wallet';
import {
  failRpcMethod,
  resetBalances,
  resetTokens,
  resetTransactions,
} from '@repo/core/mocks/handlers';
import { renderAt } from '../../../../../app/__test__/render-at';
import { rpcUrls } from '../../../../../config/rpc';
import { settingsStore } from '../../../../../stores/settings';
import usdcLogo from '../../../token-logos/usdc.svg';

setUpWalletPage();

const SIGNATURE_A =
  '5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW';
const SIGNATURE_B =
  '4hTrm8LwQe9xk2FpVbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW5VERv8NMvzbJMEkV8xnrLkEa';

const USDC_MINT = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';
const OTHER_MINT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB';

async function pickNetwork(network: string) {
  fireEvent.change(await screen.findByRole('combobox', { name: 'Network' }), {
    target: { value: network },
  });
}

describe('/wallet', () => {
  it('asksToInstallPhantom_whenNoWalletIsInstalled', async () => {
    renderAt('/wallet');

    expect(
      await screen.findByText(/No Solana wallet found/),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Phantom' })).toHaveAttribute(
      'href',
      'https://phantom.com/download',
    );
  });

  it('showsAddressAndBalance_whenWalletConnects', async () => {
    addFakeWallet();
    renderAt('/wallet');

    await connect();

    expect(await screen.findByText(walletKey().address)).toBeInTheDocument();
    expect(await screen.findByText('1.5 SOL (devnet)')).toBeInTheDocument();
  });

  it('linksToTheFaucetForThePickedNetwork_withTheAddressFilledIn', async () => {
    addFakeWallet();
    renderAt('/wallet');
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
    server.use(failRpcMethod(rpcUrls.devnet, 'getBalance'));
    addFakeWallet();
    renderAt('/wallet');
    await connect();

    expect(
      await screen.findByText(/Could not load the balance/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Get devnet SOL' }),
    ).toBeInTheDocument();
  });

  it('showsConnectButtonAgain_whenDisconnected', async () => {
    addFakeWallet();
    renderAt('/wallet');
    await connect();

    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect' }));

    expect(
      await screen.findByRole('button', { name: CONNECT }),
    ).toBeInTheDocument();
    expect(screen.queryByText(walletKey().address)).not.toBeInTheDocument();
  });

  it('showsWhyAndKeepsConnectButton_whenWalletRefuses', async () => {
    addFakeWallet({ refuseConnect: true });
    renderAt('/wallet');

    await connect();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not connect: User rejected the request.',
    );
    expect(screen.getByRole('button', { name: CONNECT })).toBeEnabled();
  });

  it('showsPlainMessage_whenWalletSharesNoAccount', async () => {
    addFakeWallet({ shareNoAccount: true });
    renderAt('/wallet');

    await connect();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not connect: The wallet shared no account.',
    );
  });

  it('showsLoading_whileWaitingForSavedWalletThatIsNotInstalled', async () => {
    localStorage.setItem(
      'kit-wallet',
      `${FAKE_WALLET_NAME}:${walletKey().address}`,
    );
    renderAt('/wallet');

    expect(await screen.findByText('Loading…')).toBeInTheDocument();
  });

  it('showsWhyAndForgetsAccount_whenDisconnectFails', async () => {
    addFakeWallet({ refuseDisconnect: true });
    renderAt('/wallet');
    await connect();

    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not disconnect: The wallet is not responding.',
    );
    expect(screen.queryByText(walletKey().address)).not.toBeInTheDocument();
  });

  it('showsOnlyConnectError_whenConnectFailsAfterFailedDisconnect', async () => {
    addFakeWallet({ refuseDisconnect: true });
    renderAt('/wallet');
    await connect();
    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect' }));
    await screen.findByRole('alert');
    const removedWalletButton = screen.getByRole('button', { name: CONNECT });
    removeFakeWallet();
    addFakeWallet({ refuseConnect: true });
    await waitFor(() => expect(removedWalletButton).not.toBeInTheDocument());

    await connect();

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Could not connect: User rejected the request.',
      ),
    );
  });

  it('dropsRefusalWithItsWallet_whenTwoWalletsShareAName', async () => {
    addFakeWallet({ refuseConnect: true });
    const unregisterSecond = installFakeWallet({
      key: walletKey(),
      name: FAKE_WALLET_NAME,
    });
    onTestFinished(unregisterSecond);
    renderAt('/wallet');
    const [refusing, other] = await screen.findAllByRole('button', {
      name: CONNECT,
    });
    if (!refusing || !other) throw new Error('Expected two Connect buttons');
    fireEvent.click(refusing);
    await screen.findByRole('alert');

    removeFakeWallet();

    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: CONNECT })).toHaveLength(1),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('showsConnectButtonAgain_whenWalletWithoutDisconnectIsDisconnected', async () => {
    addFakeWallet({ canDisconnect: false });
    renderAt('/wallet');
    await connect();

    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect' }));

    expect(
      await screen.findByRole('button', { name: CONNECT }),
    ).toBeInTheDocument();
  });

  it('showsBalance_whenTryAgainClickedAfterFailedLoad', async () => {
    server.use(failRpcMethod(rpcUrls.devnet, 'getBalance', { once: true }));
    addFakeWallet();
    renderAt('/wallet');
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
    server.use(failRpcMethod(rpcUrls.devnet, 'getBalance'));
    addFakeWallet();
    renderAt('/wallet');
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
    renderAt('/wallet');
    await connect();
    expect(await screen.findByText('2.25 SOL (devnet)')).toBeInTheDocument();

    await pickNetwork('testnet');

    expect(await screen.findByText('0.75 SOL (testnet)')).toBeInTheDocument();
    expect(screen.getByText(walletKey().address)).toBeInTheDocument();
    expect(settingsStore.getState().network).toBe('testnet');
  });

  it('listsRecentTransactionsWithExplorerLinks_whenWalletConnects', async () => {
    resetTransactions({
      [walletKey().address]: [
        { signature: SIGNATURE_A, blockTime: 1_764_756_000 },
        { signature: SIGNATURE_B, blockTime: null, failed: true },
      ],
    });
    addFakeWallet();
    renderAt('/wallet');

    await connect();

    const list = await screen.findByRole('region', {
      name: 'Recent transactions',
    });
    const rows = await within(list).findAllByRole('listitem');
    expect(rows).toHaveLength(2);
    const [first, second] = rows;
    if (!first || !second) throw new Error('Expected two rows');
    expect(
      within(first).getByRole('link', { name: '5VER…kQUW' }),
    ).toHaveAttribute(
      'href',
      `https://explorer.solana.com/tx/${SIGNATURE_A}?cluster=devnet`,
    );
    expect(first.querySelector('time')).toHaveAttribute(
      'datetime',
      '2025-12-03T10:00:00.000Z',
    );
    expect(first).not.toHaveTextContent('failed');
    expect(
      within(second).getByRole('link', { name: '4hTr…LkEa' }),
    ).toBeInTheDocument();
    expect(second).toHaveTextContent('failed');
    expect(second).toHaveTextContent('time unknown');
  });

  it('saysNoTransactionsYet_whenAccountHasNone', async () => {
    resetTransactions({ [walletKey().address]: [] });
    addFakeWallet();
    renderAt('/wallet');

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
    renderAt('/wallet');
    await connect();
    await screen.findByText('No transactions yet.');

    await pickNetwork('testnet');

    expect(
      await screen.findByRole('link', { name: '5VER…kQUW' }),
    ).toHaveAttribute(
      'href',
      `https://explorer.solana.com/tx/${SIGNATURE_A}?cluster=testnet`,
    );
  });

  it('keepsBalanceAndShowsTransactionsAfterTryAgain_whenTransactionsFailToLoad', async () => {
    server.use(
      failRpcMethod(rpcUrls.devnet, 'getSignaturesForAddress', { once: true }),
    );
    resetTransactions({ [walletKey().address]: [] });
    addFakeWallet();
    renderAt('/wallet');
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
    renderAt('/wallet');

    await connect();

    const list = await screen.findByRole('region', { name: 'Tokens' });
    const rows = await within(list).findAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      'USD Coin12.5 USDCSend',
      'Es9v…wNYB0',
    ]);
    const usdcLink = within(list).getByRole('link', { name: 'USD Coin' });
    expect(usdcLink).toHaveAttribute(
      'href',
      `https://explorer.solana.com/address/${USDC_MINT}?cluster=devnet`,
    );
    expect(usdcLink).toHaveAttribute('title', USDC_MINT);
    expect(within(usdcLink).getByRole('presentation')).toHaveAttribute(
      'src',
      usdcLogo,
    );
    expect(
      within(list).getByRole('link', { name: 'Es9v…wNYB' }),
    ).toHaveAttribute('title', OTHER_MINT);
  });

  it('saysNoSplTokensYet_whenAccountHasNone', async () => {
    resetTokens({ [walletKey().address]: [] });
    addFakeWallet();
    renderAt('/wallet');

    await connect();

    expect(await screen.findByText('No SPL tokens yet.')).toBeInTheDocument();
  });

  it('keepsBalanceAndShowsTokensAfterTryAgain_whenTokensFailToLoad', async () => {
    server.use(
      failRpcMethod(rpcUrls.devnet, 'getTokenAccountsByOwner', { once: true }),
    );
    resetTokens({ [walletKey().address]: [] });
    addFakeWallet();
    renderAt('/wallet');
    await connect();

    const error = await screen.findByRole('alert');
    expect(error).toHaveTextContent(
      'Could not load the tokens: HTTP error (500): Internal Server Error',
    );
    expect(await screen.findByText('1.5 SOL (devnet)')).toBeInTheDocument();
    fireEvent.click(within(error).getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('No SPL tokens yet.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('listsDevnetAndTestnet_whenBuildHasNoMainnetAddress', async () => {
    renderAt('/wallet');

    const picker = await screen.findByRole('combobox', { name: 'Network' });

    expect(
      within(picker)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Devnet', 'Testnet']);
  });

  it('usesDevnet_whenSavedNetworkHasNoAddressInThisBuild', async () => {
    settingsStore.getState().setNetwork('mainnet');
    addFakeWallet();
    renderAt('/wallet');

    expect(
      await screen.findByRole('combobox', { name: 'Network' }),
    ).toHaveValue('devnet');
    await connect();
    expect(await screen.findByText('1.5 SOL (devnet)')).toBeInTheDocument();
  });
});
