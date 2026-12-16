// First: it sets up the mocked RPC, which must start before Kit loads.
import {
  addFakeWallet,
  connect,
  openAccountMenu,
  setUpWalletPage,
  walletKey,
} from '../../../../../../test/wallet-page-setup';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import {
  address,
  getBase58Encoder,
  getPublicKeyFromAddress,
  getUtf8Encoder,
  signatureBytes,
  verifySignature,
} from '@solana/kit';
import {
  createFakeWalletKey,
  installFakeWallet,
} from '@repo/core/mocks/fake-wallet';
import { renderAt } from '../../../../../app/__test__/render-at';

setUpWalletPage();

async function typeMessage(text: string) {
  fireEvent.change(await screen.findByRole('textbox', { name: 'Message' }), {
    target: { value: text },
  });
}

describe('dashboard sign a message', () => {
  it('showsVerifiedSignatureOfTypedText_whenWalletSignsMessage', async () => {
    addFakeWallet();
    renderAt('/');
    await connect();
    await typeMessage('Sign this, please');

    fireEvent.click(await screen.findByRole('button', { name: 'Sign' }));

    const signing = screen.getByRole('region', { name: 'Sign a message' });
    expect(await within(signing).findByText('Verified')).toBeInTheDocument();
    const shown = within(signing).getByTitle(/^[1-9A-HJ-NP-Za-km-z]{86,88}$/);
    expect(shown).toHaveTextContent(/^.{4}….{4}$/);
    // Checked here too, so signing other bytes can't pass as Verified.
    expect(
      await verifySignature(
        await getPublicKeyFromAddress(address(walletKey().address)),
        signatureBytes(getBase58Encoder().encode(shown.title)),
        getUtf8Encoder().encode('Sign this, please'),
      ),
    ).toBe(true);
  });

  it('hidesSignature_whenMessageChangesAfterSigning', async () => {
    addFakeWallet();
    renderAt('/');
    await connect();
    fireEvent.click(await screen.findByRole('button', { name: 'Sign' }));
    await screen.findByText('Verified');

    await typeMessage('Something else');

    expect(screen.queryByText('Verified')).not.toBeInTheDocument();
  });

  it('saysSignatureDoesNotMatch_whenWalletSignsWithAnotherKey', async () => {
    const other = await createFakeWalletKey();
    addFakeWallet({ key: { ...walletKey(), secretKey: other.secretKey } });
    renderAt('/');
    await connect();

    fireEvent.click(await screen.findByRole('button', { name: 'Sign' }));

    expect(
      await screen.findByText('The signature does not match.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Verified')).not.toBeInTheDocument();
  });

  it('showsWhyAndKeepsBalance_whenWalletRefusesToSign', async () => {
    addFakeWallet({ refuseSign: true });
    renderAt('/');
    await connect();
    await screen.findByText('1.5 SOL (devnet)');

    fireEvent.click(await screen.findByRole('button', { name: 'Sign' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not sign: User rejected the request.',
    );
    expect(screen.getByText('1.5 SOL (devnet)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign' })).toBeEnabled();
  });

  it('dropsTheRefusal_whenSwitchingToAnotherWalletWithTheSameAddress', async () => {
    addFakeWallet({ refuseSign: true });
    onTestFinished(
      installFakeWallet({ key: walletKey(), name: 'Other wallet' }),
    );
    renderAt('/');
    await connect();
    fireEvent.click(await screen.findByRole('button', { name: 'Sign' }));
    await screen.findByText(/Could not sign/);

    await openAccountMenu();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Switch to Other wallet' }),
    );

    await waitFor(() =>
      expect(screen.queryByText(/Could not sign/)).toBeNull(),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Sign' }));
    expect(await screen.findByText('Verified')).toBeInTheDocument();
  });

  it('disablesSignButton_whenAccountCannotSignMessages', async () => {
    addFakeWallet({ canSignMessages: false });
    renderAt('/');

    await connect();

    expect(
      await screen.findByRole('button', {
        name: 'Wallet cannot sign messages',
      }),
    ).toBeDisabled();
  });

  it('disablesSignButton_whenMessageIsEmpty', async () => {
    addFakeWallet();
    renderAt('/');
    await connect();

    await typeMessage('');

    expect(screen.getByRole('button', { name: 'Sign' })).toBeDisabled();
  });
});
