// First: it sets up the mocked RPC, which must start before Kit loads.
import {
  addFakeWallet,
  connect,
  CONNECT_BUTTON,
  disconnect,
  openAccountMenu,
  openConnectMenu,
  removeFakeWallet,
  setUpWalletPage,
  walletKey,
} from '../../../../../../test/wallet-page-setup';
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import {
  createFakeWalletKey,
  FAKE_WALLET_NAME,
  installFakeWallet,
} from '@repo/core/mocks/fake-wallet';
import { renderAt } from '../../../../../app/__test__/render-at';
import { networkStore } from '../../../../../lib/wallet/network';
import { shortenBase58 } from '../../../../../utils/base58';

setUpWalletPage();

const OTHER_WALLET_NAME = 'Other wallet';
const SWITCH_BUTTON = { name: `Switch to ${OTHER_WALLET_NAME}` } as const;

/** Installs a second wallet with a key of its own, which it returns. */
async function addOtherWallet(
  options: Partial<Parameters<typeof installFakeWallet>[0]> = {},
) {
  const key = await createFakeWalletKey();
  onTestFinished(
    installFakeWallet({ key, name: OTHER_WALLET_NAME, ...options }),
  );
  return key;
}

/** A connect the wallet leaves unanswered until `refuse` runs. */
function pendingAnswer() {
  let refuse = () => {};
  const connectAnswer = new Promise<void>((_resolve, reject) => {
    refuse = () => reject(new Error('User rejected the request.'));
  });
  return { connectAnswer, refuse: () => refuse() };
}

async function closeMenu() {
  fireEvent.keyDown(document.body, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

const MENU_BUTTON = { name: 'Connect' } as const;

async function header() {
  return within(await screen.findByTestId('app-header'));
}

describe('header wallet menu', () => {
  it('connectsFromAPageOtherThanWallet_andShowsTheShortAddress', async () => {
    addFakeWallet();
    renderAt('/settings');

    await connect();

    expect(
      await (await header()).findByText(shortenBase58(walletKey().address)),
    ).toHaveAttribute('title', walletKey().address);
  });

  it('showsTheWalletName_whenConnected', async () => {
    addFakeWallet();
    renderAt('/settings');

    await connect();

    expect(
      await (await header()).findByRole('img', { name: FAKE_WALLET_NAME }),
    ).toBeInTheDocument();
  });

  it('keepsTheConnection_whenMovingToTheDashboard', async () => {
    addFakeWallet();
    const router = renderAt('/settings');
    await connect();
    await (await header()).findByText(shortenBase58(walletKey().address));

    await router.navigate({ to: '/' });

    expect(await screen.findByText(walletKey().address)).toBeInTheDocument();
    expect((await header()).queryByRole('button', MENU_BUTTON)).toBeNull();
  });

  it('savesTheNetwork_whenPickedOnAPageOtherThanWallet', async () => {
    renderAt('/settings');

    fireEvent.change(
      await (await header()).findByRole('combobox', { name: 'Network' }),
      { target: { value: 'testnet' } },
    );

    expect(networkStore.getState().network).toBe('testnet');
  });

  it('asksToInstallPhantom_whenNoWalletIsInstalled', async () => {
    renderAt('/settings');

    await openConnectMenu();

    expect(
      await screen.findByText(/No Solana wallet found/),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Phantom' })).toHaveAttribute(
      'href',
      'https://phantom.com/download',
    );
  });

  // Tests run on real network addresses, served by MSW, so the link shows.
  it('linksToTheDemoSite_whenNoWalletIsInstalledOnARealNetwork', async () => {
    renderAt('/settings');

    await openConnectMenu();

    expect(
      await screen.findByRole('link', { name: 'No wallet? Try the demo' }),
    ).toHaveAttribute('href', 'https://seance-dev.andrejkolic.com');
  });

  it('linksToTheDemoSiteBelowTheWallets_onARealNetwork', async () => {
    addFakeWallet();
    renderAt('/settings');

    await openConnectMenu();

    const menu = within(await screen.findByRole('dialog', { name: 'Wallets' }));
    expect(await menu.findByRole('button', CONNECT_BUTTON)).toBeVisible();
    expect(
      menu.getByRole('link', { name: 'No wallet? Try the demo' }),
    ).toHaveAttribute('href', 'https://seance-dev.andrejkolic.com');
  });

  it('copiesTheFullAddressAndSaysSo_whenCopyAddressIsPicked', async () => {
    const writeText = vi.fn<Clipboard['writeText']>(() => Promise.resolve());
    // jsdom's navigator has no clipboard, so the test adds one.
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    onTestFinished(() => void Reflect.deleteProperty(navigator, 'clipboard'));
    addFakeWallet();
    renderAt('/settings');
    await connect();
    await openAccountMenu();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Copy address' }),
    );

    expect(
      await screen.findByRole('button', { name: 'Copied' }),
    ).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(walletKey().address);
  });

  it('offersToCopyAgain_whenTheAccountChangesWhileTheMenuIsOpen', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.resolve() },
      configurable: true,
    });
    onTestFinished(() => void Reflect.deleteProperty(navigator, 'clipboard'));
    const otherKey = await createFakeWalletKey();
    let switchAccount: ((next: typeof otherKey) => void) | undefined;
    addFakeWallet({
      onInstall: (switchTo) => {
        switchAccount = switchTo;
      },
    });
    renderAt('/settings');
    await connect();
    await openAccountMenu();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Copy address' }),
    );
    await screen.findByRole('button', { name: 'Copied' });

    act(() => switchAccount?.(otherKey));

    expect(
      await screen.findByText(shortenBase58(otherKey.address)),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Copy address' }),
    ).toBeInTheDocument();
  });

  // jsdom has no clipboard, like a page on plain http.
  it('saysItCouldNotCopy_whenThereIsNoClipboard', async () => {
    addFakeWallet();
    renderAt('/settings');
    await connect();
    await openAccountMenu();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Copy address' }),
    );

    expect(
      await screen.findByRole('button', { name: 'Could not copy' }),
    ).toBeInTheDocument();
  });

  it('showsConnectButtonAgain_whenDisconnected', async () => {
    addFakeWallet();
    renderAt('/settings');
    await connect();

    await disconnect();

    expect(
      await (await header()).findByRole('button', MENU_BUTTON),
    ).toBeInTheDocument();
    expect(
      (await header()).queryByText(shortenBase58(walletKey().address)),
    ).not.toBeInTheDocument();
  });

  it('showsWhyAndKeepsConnectButton_whenWalletRefuses', async () => {
    addFakeWallet({ refuseConnect: true });
    renderAt('/settings');

    await connect();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not connect: User rejected the request.',
    );
    expect(screen.getByRole('button', CONNECT_BUTTON)).toBeEnabled();
  });

  it('dropsConnectError_whenMenuIsClosed', async () => {
    addFakeWallet({ refuseConnect: true });
    renderAt('/settings');
    await connect();
    await screen.findByRole('alert');

    fireEvent.keyDown(document.body, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('button', CONNECT_BUTTON)).toBeNull();
    });
    await openConnectMenu();

    await screen.findByRole('button', CONNECT_BUTTON);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('showsWhyOnReopening_whenWalletRefusesAfterMenuIsClosed', async () => {
    const { connectAnswer, refuse } = pendingAnswer();
    addFakeWallet({ connectAnswer });
    renderAt('/settings');
    await connect();
    await closeMenu();

    await openConnectMenu();
    expect(await screen.findByRole('button', CONNECT_BUTTON)).toBeDisabled();
    await closeMenu();
    await act(async () => refuse());
    await openConnectMenu();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not connect: User rejected the request.',
    );
    expect(screen.getByRole('button', CONNECT_BUTTON)).toBeEnabled();
  });

  it('showsPlainMessage_whenWalletSharesNoAccount', async () => {
    addFakeWallet({ shareNoAccount: true });
    renderAt('/settings');

    await connect();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not connect: The wallet shared no account.',
    );
  });

  it('showsWhy_whenWalletSharesAnAccountThePluginDrops', async () => {
    addFakeWallet({ shareForgedAccount: true });
    renderAt('/settings');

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
    renderAt('/settings');

    expect(await screen.findByText('Loading…')).toBeInTheDocument();
  });

  it('showsWhyAndForgetsAccount_whenDisconnectFails', async () => {
    addFakeWallet({ refuseDisconnect: true });
    renderAt('/settings');
    await connect();

    await disconnect();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not disconnect: The wallet is not responding.',
    );
    expect(
      (await header()).queryByText(shortenBase58(walletKey().address)),
    ).not.toBeInTheDocument();
  });

  it('showsOnlyConnectError_whenConnectFailsAfterFailedDisconnect', async () => {
    addFakeWallet({ refuseDisconnect: true });
    renderAt('/settings');
    await connect();
    await disconnect();
    await screen.findByRole('alert');
    await openConnectMenu();
    const removedWalletButton = await screen.findByRole(
      'button',
      CONNECT_BUTTON,
    );
    removeFakeWallet();
    addFakeWallet({ refuseConnect: true });
    await waitFor(() => expect(removedWalletButton).not.toBeInTheDocument());

    fireEvent.click(await screen.findByRole('button', CONNECT_BUTTON));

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
    renderAt('/settings');
    await openConnectMenu();
    const [refusing, other] = await screen.findAllByRole(
      'button',
      CONNECT_BUTTON,
    );
    if (!refusing || !other) throw new Error('Expected two Connect buttons');
    fireEvent.click(refusing);
    await screen.findByRole('alert');

    removeFakeWallet();

    await waitFor(() =>
      expect(screen.getAllByRole('button', CONNECT_BUTTON)).toHaveLength(1),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('showsConnectButtonAgain_whenWalletWithoutDisconnectIsDisconnected', async () => {
    addFakeWallet({ canDisconnect: false });
    renderAt('/settings');
    await connect();

    await disconnect();

    expect(
      await (await header()).findByRole('button', MENU_BUTTON),
    ).toBeInTheDocument();
  });

  it('connectsTheOtherWalletAndClosesTheMenu_whenSwitchIsPicked', async () => {
    addFakeWallet();
    const otherKey = await addOtherWallet();
    renderAt('/settings');
    await connect();
    await openAccountMenu();

    fireEvent.click(await screen.findByRole('button', SWITCH_BUTTON));

    expect(
      await (await header()).findByText(shortenBase58(otherKey.address)),
    ).toBeInTheDocument();
    expect(
      (await header()).getByRole('img', { name: OTHER_WALLET_NAME }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Disconnect' })).toBeNull(),
    );
  });

  it('keepsTheFirstWalletAndShowsWhy_whenTheOtherRefuses', async () => {
    addFakeWallet();
    await addOtherWallet({ refuseConnect: true });
    renderAt('/settings');
    await connect();
    await openAccountMenu();

    fireEvent.click(await screen.findByRole('button', SWITCH_BUTTON));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not connect: User rejected the request.',
    );
    expect(
      screen.getByText(shortenBase58(walletKey().address)),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', SWITCH_BUTTON)).toBeEnabled();
  });

  it('showsWhyOnReopening_whenTheOtherRefusesAfterTheMenuIsClosed', async () => {
    const { connectAnswer, refuse } = pendingAnswer();
    addFakeWallet();
    await addOtherWallet({ connectAnswer });
    renderAt('/settings');
    await connect();
    await openAccountMenu();
    fireEvent.click(await screen.findByRole('button', SWITCH_BUTTON));
    await closeMenu();

    await act(async () => refuse());
    await openAccountMenu();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not connect: User rejected the request.',
    );
  });

  it('connectsAThirdWallet_whenTheSecondNeverAnswers', async () => {
    addFakeWallet();
    await addOtherWallet({ connectAnswer: pendingAnswer().connectAnswer });
    const thirdKey = await addOtherWallet({ name: 'Third wallet' });
    renderAt('/settings');
    await connect();
    await openAccountMenu();
    fireEvent.click(await screen.findByRole('button', SWITCH_BUTTON));

    fireEvent.click(
      await screen.findByRole('button', { name: 'Switch to Third wallet' }),
    );

    expect(
      await (await header()).findByText(shortenBase58(thirdKey.address)),
    ).toBeInTheDocument();
  });

  it('showsNoSwitchRow_whenOnlyOneWalletIsInstalled', async () => {
    addFakeWallet();
    renderAt('/settings');
    await connect();

    await openAccountMenu();

    // Only the menu: the header has a "Switch to light theme" button.
    const menu = within(await screen.findByRole('dialog', { name: 'Wallet' }));
    expect(menu.getByRole('button', { name: 'Disconnect' })).toBeVisible();
    expect(menu.queryByRole('button', { name: /^Switch to/ })).toBeNull();
  });
});
