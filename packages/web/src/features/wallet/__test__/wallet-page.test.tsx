import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import {
  FAKE_ACCOUNT,
  FAKE_ACCOUNT_PUBLIC_KEY,
  FAKE_WALLET_NAME,
  installFakeWallet,
} from '@repo/core/mocks/fake-wallet';
import { resetBalances } from '@repo/core/mocks/handlers';
import { createServer } from '@repo/core/mocks/node';
import { renderAt } from '../../../app/__test__/render-at';
import { apiBaseUrl } from '../../../config/api';

const server = createServer(apiBaseUrl);
let unregister: (() => void) | undefined;

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  resetBalances();
  localStorage.clear();
});
afterEach(() => {
  unregister?.();
  unregister = undefined;
  server.resetHandlers();
});
afterAll(() => server.close());

const CONNECT = `Connect ${FAKE_WALLET_NAME}`;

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
    // The wallet client reads the saved wallet once, when its module loads.
    vi.resetModules();
    const { walletClient } = await import('../client');
    // Otherwise it keeps waiting, and connects the next test's wallet.
    onTestFinished(() => walletClient[Symbol.dispose]());
    const fresh = await import('../../../app/__test__/render-at');
    fresh.renderAt('/wallet');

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
    server.use(
      http.post(apiBaseUrl, () => new HttpResponse(null, { status: 500 }), {
        once: true,
      }),
    );
    addFakeWallet();
    renderAt('/wallet');
    await connect();

    const error = await screen.findByTestId('route-error');
    // the layout around the page stays
    expect(screen.getByTestId('app-header')).toBeInTheDocument();
    fireEvent.click(within(error).getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('1.5 SOL (devnet)')).toBeInTheDocument();
    expect(screen.queryByTestId('route-error')).not.toBeInTheDocument();
  });
});
