// First: it sets up the mocked RPC, which must start before Kit loads.
import {
  addFakeWallet,
  connect,
  CONNECT_BUTTON,
  removeFakeWallet,
  setUpWalletPage,
  walletKey,
} from '../../../../../../test/wallet-page-setup';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import {
  FAKE_WALLET_NAME,
  installFakeWallet,
} from '@repo/core/mocks/fake-wallet';
import { renderAt } from '../../../../../app/__test__/render-at';
import { networkStore } from '../../../../../lib/wallet/network';
import { shortenBase58 } from '../../../../../utils/base58';

setUpWalletPage();

async function header() {
  return within(await screen.findByTestId('app-header'));
}

describe('header wallet menu', () => {
  it('connectsFromAPageOtherThanWallet_andShowsTheShortAddress', async () => {
    addFakeWallet();
    renderAt('/about');

    await connect();

    expect(
      await (await header()).findByText(shortenBase58(walletKey().address)),
    ).toHaveAttribute('title', walletKey().address);
  });

  it('keepsTheConnection_whenMovingToTheWalletPage', async () => {
    addFakeWallet();
    const router = renderAt('/about');
    await connect();
    await (await header()).findByText(shortenBase58(walletKey().address));

    await router.navigate({ to: '/wallet' });

    expect(await screen.findByText(walletKey().address)).toBeInTheDocument();
    expect((await header()).queryByRole('button', CONNECT_BUTTON)).toBeNull();
  });

  it('savesTheNetwork_whenPickedOnAPageOtherThanWallet', async () => {
    renderAt('/about');

    fireEvent.change(
      await (await header()).findByRole('combobox', { name: 'Network' }),
      { target: { value: 'testnet' } },
    );

    expect(networkStore.getState().network).toBe('testnet');
  });

  it('pointsToTheHeader_whenTheWalletPageHasNoConnectedWallet', async () => {
    addFakeWallet();
    renderAt('/wallet');

    expect(
      await within(await screen.findByTestId('wallet-page')).findByText(
        'Connect a wallet with the Connect button at the top of the page.',
      ),
    ).toBeInTheDocument();
  });

  it('asksToInstallPhantom_whenNoWalletIsInstalled', async () => {
    renderAt('/wallet');

    expect(
      await screen.findByText(/No Solana wallet found/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Phantom', hidden: true }),
    ).toHaveAttribute('href', 'https://phantom.com/download');
  });

  it('showsConnectButtonAgain_whenDisconnected', async () => {
    addFakeWallet();
    renderAt('/wallet');
    await connect();

    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect' }));

    expect(
      await screen.findByRole('button', CONNECT_BUTTON),
    ).toBeInTheDocument();
    expect(screen.queryByText(walletKey().address)).not.toBeInTheDocument();
  });

  it('showsWhyAndKeepsConnectButton_whenWalletRefuses', async () => {
    addFakeWallet({ refuseConnect: true });
    renderAt('/wallet');

    await connect();

    expect(
      await screen.findByRole('alert', { hidden: true }),
    ).toHaveTextContent('Could not connect: User rejected the request.');
    expect(screen.getByRole('button', CONNECT_BUTTON)).toBeEnabled();
  });

  it('dropsConnectError_whenMenuIsClosed', async () => {
    addFakeWallet({ refuseConnect: true });
    renderAt('/wallet');
    await connect();
    const alert = await screen.findByRole('alert', { hidden: true });
    const menu = alert.closest('[popover]');
    if (!menu) throw new Error('The connect error is not in the menu.');

    // jsdom can't close a popover, so the test sends the event closing fires.
    fireEvent(menu, Object.assign(new Event('toggle'), { newState: 'closed' }));

    await waitFor(() => {
      expect(screen.queryByRole('alert', { hidden: true })).toBeNull();
    });
  });

  it('showsPlainMessage_whenWalletSharesNoAccount', async () => {
    addFakeWallet({ shareNoAccount: true });
    renderAt('/wallet');

    await connect();

    expect(
      await screen.findByRole('alert', { hidden: true }),
    ).toHaveTextContent('Could not connect: The wallet shared no account.');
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
    const removedWalletButton = screen.getByRole('button', CONNECT_BUTTON);
    removeFakeWallet();
    addFakeWallet({ refuseConnect: true });
    await waitFor(() => expect(removedWalletButton).not.toBeInTheDocument());

    await connect();

    await waitFor(() =>
      expect(screen.getByRole('alert', { hidden: true })).toHaveTextContent(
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
    const [refusing, other] = await screen.findAllByRole(
      'button',
      CONNECT_BUTTON,
    );
    if (!refusing || !other) throw new Error('Expected two Connect buttons');
    fireEvent.click(refusing);
    await screen.findByRole('alert', { hidden: true });

    removeFakeWallet();

    await waitFor(() =>
      expect(screen.getAllByRole('button', CONNECT_BUTTON)).toHaveLength(1),
    );
    expect(
      screen.queryByRole('alert', { hidden: true }),
    ).not.toBeInTheDocument();
  });

  it('showsConnectButtonAgain_whenWalletWithoutDisconnectIsDisconnected', async () => {
    addFakeWallet({ canDisconnect: false });
    renderAt('/wallet');
    await connect();

    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect' }));

    expect(
      await screen.findByRole('button', CONNECT_BUTTON),
    ).toBeInTheDocument();
  });
});
