// First: it sets up the mocked RPC, which must start before Kit loads.
import {
  addFakeWallet,
  connect,
  setUpWalletPage,
  walletKey,
} from '../../../../../../test/wallet-page-setup';
import { server } from '../../../../../../test/rpc-server';
import { fireEvent, screen, within } from '@testing-library/react';
import { ws } from 'msw';
import {
  failRpcMethod,
  resetBalances,
  resetTokens,
  resetTransactions,
  tokenAccountAddress,
} from '@repo/core/mocks/handlers';
import { renderAt } from '../../../../../app/__test__/render-at';
import { rpcUrls } from '../../../../../config/rpc';

setUpWalletPage();

const RECIPIENT = 'GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp';
const USDC_MINT = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';

function usdcRow() {
  const tokens = screen.getByRole('region', { name: 'Tokens' });
  const [row] = within(tokens)
    .getAllByRole('listitem')
    // By the link's full mint, because the row names the token only on devnet.
    .filter((item) =>
      within(item)
        .getAllByRole('link')
        .some((link) => link.title === USDC_MINT),
    );
  if (!row) throw new Error('No USDC row');
  return row;
}

// Connects the fake wallet and opens the USDC row's send dialog.
async function openUsdcForm() {
  addFakeWallet();
  renderAt('/wallet');
  await connect();
  await screen.findByText('1.5 SOL (devnet)');
  await screen.findByText('12.5 USDC');
  fireEvent.click(within(usdcRow()).getByRole('button', { name: 'Send' }));
  return screen.getByRole('dialog', { name: 'Send USD Coin' });
}

function fillTransfer(form: HTMLElement, recipient: string, amount: string) {
  fireEvent.change(
    within(form).getByRole('textbox', { name: 'Recipient address' }),
    { target: { value: recipient } },
  );
  fireEvent.change(within(form).getByRole('textbox', { name: 'Amount' }), {
    target: { value: amount },
  });
}

describe('/wallet send a token', () => {
  it('sendsTheTokenAndShowsTheSignatureAndNewAmounts_whenRecipientHasItsTokenAccount', async () => {
    const form = await openUsdcForm();

    fillTransfer(form, RECIPIENT, '2.5');
    expect(
      await within(form).findByText('Network fee: 0.000005 SOL'),
    ).toBeInTheDocument();
    const send = within(form).getByRole('button', { name: 'Send' });
    await vi.waitFor(() => expect(send).toBeEnabled());
    expect(
      within(form).queryByText(/new token account/),
    ).not.toBeInTheDocument();
    fireEvent.click(send);

    const link = await within(form).findByRole('link');
    expect(link).toHaveAttribute(
      'href',
      `https://explorer.solana.com/tx/${link.getAttribute('title') ?? ''}?cluster=devnet`,
    );
    expect(await screen.findByText('10 USDC')).toBeInTheDocument();
    expect(
      await screen.findByText('1.499995 SOL (devnet)'),
    ).toBeInTheDocument();
    expect(within(form).getByRole('textbox', { name: 'Amount' })).toHaveValue(
      '',
    );
  });

  it('showsAndChargesTheNewTokenAccount_whenRecipientHasNone', async () => {
    resetTokens({ [RECIPIENT]: [] });
    const form = await openUsdcForm();

    fillTransfer(form, RECIPIENT, '2.5');

    expect(
      await within(form).findByText(
        "Recipient's new token account: 0.00203928 SOL",
      ),
    ).toBeInTheDocument();
    const send = within(form).getByRole('button', { name: 'Send' });
    await vi.waitFor(() => expect(send).toBeEnabled());
    fireEvent.click(send);
    expect(
      await screen.findByText('1.49795572 SOL (devnet)'),
    ).toBeInTheDocument();
  });

  it('refusesAndDisablesSend_whenRecipientIsNotAWallet', async () => {
    const tokenAccount = await tokenAccountAddress(
      walletKey().address,
      USDC_MINT,
    );
    const form = await openUsdcForm();

    fillTransfer(form, tokenAccount, '1');

    expect(await within(form).findByRole('alert')).toHaveTextContent(
      "This address is not a wallet, such as a token account or a program: no one could use tokens sent to it. Paste the wallet's address.",
    );
    expect(within(form).getByRole('button', { name: 'Send' })).toBeDisabled();
  });

  it('keepsSendDisabledUntilTheRecipientIsAnAddress_whenRecipientIsNotAnAddress', async () => {
    const form = await openUsdcForm();
    const send = within(form).getByRole('button', { name: 'Send' });

    fillTransfer(form, 'not-an-address', '1');
    expect(send).toBeDisabled();

    fillTransfer(form, RECIPIENT, '1');
    await vi.waitFor(() => expect(send).toBeEnabled());
  });

  it('refusesAndDisablesSend_whenRecipientIsTheSender', async () => {
    const form = await openUsdcForm();

    fillTransfer(form, walletKey().address, '1');

    expect(await within(form).findByRole('alert')).toHaveTextContent(
      'This is your own address: the tokens would stay where they are.',
    );
    expect(within(form).getByRole('button', { name: 'Send' })).toBeDisabled();
  });

  it('refusesAndDisablesSend_whenAmountIsMoreThanTheAccountHolds', async () => {
    const form = await openUsdcForm();

    fillTransfer(form, RECIPIENT, '12.6');

    expect(await within(form).findByRole('alert')).toHaveTextContent(
      'The account holds less of this token than the amount.',
    );
    expect(within(form).getByRole('button', { name: 'Send' })).toBeDisabled();
  });

  it('refusesAndDisablesSend_whenSolCannotPayTheFeeAndNewTokenAccount', async () => {
    resetBalances({ [walletKey().address]: 1_000_000n });
    resetTokens({ [RECIPIENT]: [] });
    addFakeWallet();
    renderAt('/wallet');
    await connect();
    await screen.findByText('0.001 SOL (devnet)');
    await screen.findByText('12.5 USDC');
    fireEvent.click(within(usdcRow()).getByRole('button', { name: 'Send' }));
    const form = screen.getByRole('dialog', { name: 'Send USD Coin' });

    fillTransfer(form, RECIPIENT, '1');

    expect(await within(form).findByRole('alert')).toHaveTextContent(
      'Not enough SOL to pay 0.00204428 SOL for this send.',
    );
    expect(within(form).getByRole('button', { name: 'Send' })).toBeDisabled();
  });

  it('keepsSendDisabledUntilTheAddressIsTicked_whenRecipientWasNeverUsed', async () => {
    resetBalances({ [RECIPIENT]: 0n });
    resetTransactions({ [RECIPIENT]: [] });
    resetTokens({ [RECIPIENT]: [] });
    const form = await openUsdcForm();

    fillTransfer(form, RECIPIENT, '1');

    expect(await within(form).findByRole('alert')).toHaveTextContent(
      'This address has no SOL and no transactions. If it is mistyped, no one can ever use the tokens you send to it.',
    );
    const send = within(form).getByRole('button', { name: 'Send' });
    await within(form).findByText(/new token account/);
    expect(send).toBeDisabled();
    fireEvent.click(
      within(form).getByRole('checkbox', { name: 'I checked the address' }),
    );
    await vi.waitFor(() => expect(send).toBeEnabled());
  });

  it('keepsSendDisabled_whenTheRecipientCheckFails', async () => {
    server.use(failRpcMethod(rpcUrls.devnet, 'getAccountInfo'));
    const form = await openUsdcForm();

    fillTransfer(form, RECIPIENT, '1');

    expect(await within(form).findByRole('alert')).toHaveTextContent(
      "Could not check the recipient's address.",
    );
    expect(within(form).getByRole('button', { name: 'Send' })).toBeDisabled();
  });

  it('keepsSendDisabled_whenTheNewTokenAccountRentFails', async () => {
    resetTokens({ [RECIPIENT]: [] });
    server.use(
      failRpcMethod(rpcUrls.devnet, 'getMinimumBalanceForRentExemption'),
    );
    const form = await openUsdcForm();

    fillTransfer(form, RECIPIENT, '1');

    expect(
      await within(form).findByText(
        "Could not load what the recipient's new token account costs.",
      ),
    ).toBeInTheDocument();
    expect(within(form).getByRole('button', { name: 'Send' })).toBeDisabled();
  });

  it('keepsTheDialogWithItsResult_afterSendingTheWholeBalance', async () => {
    const form = await openUsdcForm();

    fillTransfer(form, RECIPIENT, '12.5');
    const send = within(form).getByRole('button', { name: 'Send' });
    await vi.waitFor(() => expect(send).toBeEnabled());
    fireEvent.click(send);
    await within(usdcRow()).findByText('0 USDC');

    expect(await within(form).findByRole('link')).toBeInTheDocument();
    fireEvent.click(within(form).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      within(usdcRow()).queryByRole('button', { name: 'Send' }),
    ).not.toBeInTheDocument();
  });

  it('linksTheTransfer_whenItsConfirmationConnectionDrops', async () => {
    server.use(
      ws
        .link(rpcUrls.devnet.replace(/^http/, 'ws'))
        .addEventListener('connection', ({ client }) => {
          client.addEventListener('message', () => {
            client.close(1011, 'Service unavailable');
          });
        }),
    );
    const form = await openUsdcForm();

    fillTransfer(form, RECIPIENT, '2.5');
    const send = within(form).getByRole('button', { name: 'Send' });
    await vi.waitFor(() => expect(send).toBeEnabled());
    fireEvent.click(send);

    const alert = await within(form).findByRole('alert');
    expect(alert).toHaveTextContent(/^Could not confirm the transfer \(.+\)\./);
    const link = within(alert).getByRole('link');
    expect(link).toHaveAttribute(
      'href',
      `https://explorer.solana.com/tx/${link.getAttribute('title') ?? ''}?cluster=devnet`,
    );
    expect(await screen.findByText('10 USDC')).toBeInTheDocument();
  });

  it('closesTheDialog_whenTheNetworkChanges', async () => {
    await openUsdcForm();

    fireEvent.change(screen.getByRole('combobox', { name: 'Network' }), {
      target: { value: 'testnet' },
    });

    await screen.findByText('1.5 SOL (testnet)');
    expect(
      await within(usdcRow()).findByRole('button', { name: 'Send' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keepsTheDialogOpen_whileSending', async () => {
    const dialog = await openUsdcForm();
    fillTransfer(dialog, RECIPIENT, '2.5');
    const send = within(dialog).getByRole('button', { name: 'Send' });
    await vi.waitFor(() => expect(send).toBeEnabled());

    fireEvent.click(send);

    await within(dialog).findByText('Sending…');
    expect(
      within(dialog).getByRole('button', { name: 'Close' }),
    ).toBeDisabled();
    const cancel = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
  });

  it('closesTheDialog_whenCloseIsClicked', async () => {
    const dialog = await openUsdcForm();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      within(usdcRow()).getByRole('button', { name: 'Send' }),
    ).toBeInTheDocument();
  });

  it('startsWithAnEmptyForm_whenReopened', async () => {
    const dialog = await openUsdcForm();
    fillTransfer(dialog, RECIPIENT, '2.5');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));

    fireEvent.click(within(usdcRow()).getByRole('button', { name: 'Send' }));

    const reopened = screen.getByRole('dialog', { name: 'Send USD Coin' });
    expect(
      within(reopened).getByRole('textbox', { name: 'Recipient address' }),
    ).toHaveValue('');
  });
});
