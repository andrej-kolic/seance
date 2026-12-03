import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import {
  FAKE_ACCOUNT,
  FAKE_ACCOUNT_PUBLIC_KEY,
  FAKE_WALLET_NAME,
  installFakeWallet,
} from '@repo/core/mocks/fake-wallet';
import {
  failRpcMethod,
  resetBalances,
  resetTransactions,
} from '@repo/core/mocks/handlers';
import { createServer } from '@repo/core/mocks/node';
import { renderAt } from '../../../app/__test__/render-at';
import { rpcUrls } from '../../../config/rpc';
import { settingsStore } from '../../../stores/settings';

const server = createServer({ rpcUrls });
let unregister: (() => void) | undefined;

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  resetBalances();
  resetTransactions();
  localStorage.clear();
  // The store outlives localStorage.clear(); a test's pick would stay.
  settingsStore.getState().setNetwork('devnet');
});
afterEach(() => {
  unregister?.();
  unregister = undefined;
  server.resetHandlers();
});
afterAll(() => server.close());

const CONNECT = `Connect ${FAKE_WALLET_NAME}`;
const SIGNATURE_A =
  '5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW';
const SIGNATURE_B =
  '4hTrm8LwQe9xk2FpVbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW5VERv8NMvzbJMEkV8xnrLkEa';

function addFakeWallet(
  options: Partial<Parameters<typeof installFakeWallet>[0]> = {},
) {
  unregister = installFakeWallet({
    address: FAKE_ACCOUNT,
    publicKey: FAKE_ACCOUNT_PUBLIC_KEY,
    name: FAKE_WALLET_NAME,
    ...options,
  });
}

async function connect() {
  fireEvent.click(await screen.findByRole('button', { name: CONNECT }));
}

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

    expect(await screen.findByText(FAKE_ACCOUNT)).toBeInTheDocument();
    expect(await screen.findByText('1.5 SOL (devnet)')).toBeInTheDocument();
  });

  it('showsConnectButtonAgain_whenDisconnected', async () => {
    addFakeWallet();
    renderAt('/wallet');
    await connect();

    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect' }));

    expect(
      await screen.findByRole('button', { name: CONNECT }),
    ).toBeInTheDocument();
    expect(screen.queryByText(FAKE_ACCOUNT)).not.toBeInTheDocument();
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
    localStorage.setItem('kit-wallet', `${FAKE_WALLET_NAME}:${FAKE_ACCOUNT}`);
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
    expect(screen.queryByText(FAKE_ACCOUNT)).not.toBeInTheDocument();
  });

  it('showsOnlyConnectError_whenConnectFailsAfterFailedDisconnect', async () => {
    addFakeWallet({ refuseDisconnect: true });
    renderAt('/wallet');
    await connect();
    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect' }));
    await screen.findByRole('alert');
    const removedWalletButton = screen.getByRole('button', { name: CONNECT });
    unregister?.();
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
      address: FAKE_ACCOUNT,
      publicKey: FAKE_ACCOUNT_PUBLIC_KEY,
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

    unregister?.();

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
    expect(screen.getByText(FAKE_ACCOUNT)).toBeInTheDocument();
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
      { [FAKE_ACCOUNT]: 2_250_000_000n },
      { testnet: { [FAKE_ACCOUNT]: 750_000_000n } },
    );
    addFakeWallet();
    renderAt('/wallet');
    await connect();
    expect(await screen.findByText('2.25 SOL (devnet)')).toBeInTheDocument();

    await pickNetwork('testnet');

    expect(await screen.findByText('0.75 SOL (testnet)')).toBeInTheDocument();
    expect(screen.getByText(FAKE_ACCOUNT)).toBeInTheDocument();
    expect(settingsStore.getState().network).toBe('testnet');
  });

  it('listsRecentTransactionsWithExplorerLinks_whenWalletConnects', async () => {
    resetTransactions({
      [FAKE_ACCOUNT]: [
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
    resetTransactions({ [FAKE_ACCOUNT]: [] });
    addFakeWallet();
    renderAt('/wallet');

    await connect();

    expect(await screen.findByText('No transactions yet.')).toBeInTheDocument();
  });

  it('listsPickedNetworksTransactions_whenNetworkChanges', async () => {
    resetTransactions(
      { [FAKE_ACCOUNT]: [] },
      {
        testnet: {
          [FAKE_ACCOUNT]: [{ signature: SIGNATURE_A, blockTime: null }],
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
    resetTransactions({ [FAKE_ACCOUNT]: [] });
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
