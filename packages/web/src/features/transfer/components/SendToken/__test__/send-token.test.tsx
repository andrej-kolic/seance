// First: it sets up the mocked RPC, which must start before Kit loads.
import {
  addFakeWallet,
  connect,
  setUpWalletPage,
  walletKey,
} from '../../../../../../test/wallet-page-setup';
import { RPC_URLS, server } from '../../../../../../test/rpc-server';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { ws } from 'msw';
import {
  failRpcMethod,
  resetBalances,
  resetTokens,
  resetTransactions,
  tokenAccountAddress,
} from '@repo/core/mocks/handlers';
import { renderAt } from '../../../../../app/__test__/render-at';

setUpWalletPage();

const RECIPIENT = 'GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp';
const USDC_MINT = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';

function usdcRow() {
  const tokens = screen.getByRole('region', { name: 'Tokens' });
  const [row] = within(tokens)
    .getAllByRole('row')
    // By the link's full mint, because the row names the token only on devnet.
    .filter((item) =>
      within(item)
        .getAllByRole('link')
        .some((link) => link.title === USDC_MINT),
    );
  if (!row) throw new Error('No USDC row');
  return row;
}

function sendSection() {
  return screen.getByRole('region', { name: 'Send' });
}

function assetPicker() {
  return within(sendSection()).getByRole('combobox', { name: 'Asset' });
}

// Picks an asset in the Send section by its label, such as `SOL` or `USDC`.
function pickAsset(label: string) {
  const option = within(assetPicker()).getByRole('option', { name: label });
  fireEvent.change(assetPicker(), {
    target: { value: option.getAttribute('value') },
  });
}

// Picks USDC in the Send section once the tokens load; returns the section.
async function pickUsdc() {
  await screen.findByText('12.5 USDC');
  await within(assetPicker()).findByRole('option', { name: 'USDC' });
  pickAsset('USDC');
  return sendSection();
}

// Connects the fake wallet and picks USDC in the Send section.
async function openUsdcForm() {
  addFakeWallet();
  renderAt('/');
  await connect();
  await screen.findByText('1.5 SOL (devnet)');
  return pickUsdc();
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

describe('dashboard send a token', () => {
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
    renderAt('/');
    await connect();
    await screen.findByText('0.001 SOL (devnet)');
    const form = await pickUsdc();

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
    server.use(failRpcMethod(RPC_URLS.devnet, 'getAccountInfo'));
    const form = await openUsdcForm();

    fillTransfer(form, RECIPIENT, '1');

    expect(await within(form).findByRole('alert')).toHaveTextContent(
      "Could not check the recipient's address.",
    );
    expect(within(form).getByRole('button', { name: 'Send' })).toBeDisabled();
  });

  it('saysItChecksTheRecipient_untilTheCheckLoads', async () => {
    const form = await openUsdcForm();

    fillTransfer(form, RECIPIENT, '1');

    const status = within(form).getByRole('status');
    expect(status).toHaveTextContent("Checking the recipient's address…");
    await vi.waitFor(() => expect(status).toBeEmptyDOMElement());
    await vi.waitFor(() =>
      expect(within(form).getByRole('button', { name: 'Send' })).toBeEnabled(),
    );
  });

  it('keepsTheLoadedCheck_whenItsReloadFails', async () => {
    const form = await openUsdcForm();
    fillTransfer(form, RECIPIENT, '1');
    const send = within(form).getByRole('button', { name: 'Send' });
    await vi.waitFor(() => expect(send).toBeEnabled());
    const failedReplies: number[] = [];
    const countFailedReplies = ({ response }: { response: Response }) => {
      if (response.status === 500) failedReplies.push(response.status);
    };
    server.events.on('response:mocked', countFailedReplies);
    try {
      server.use(failRpcMethod(RPC_URLS.devnet, 'getAccountInfo'));

      // The queries reload when the window becomes visible again.
      act(() => void window.dispatchEvent(new Event('visibilitychange')));
      await vi.waitFor(() => expect(failedReplies).not.toHaveLength(0));
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

      expect(within(form).queryByRole('alert')).not.toBeInTheDocument();
      expect(send).toBeEnabled();
    } finally {
      server.events.removeListener('response:mocked', countFailedReplies);
    }
  });

  it('showsTheResult_whenTheFormResetsWhileSending', async () => {
    const form = await openUsdcForm();
    fillTransfer(form, RECIPIENT, '1');
    const send = within(form).getByRole('button', { name: 'Send' });
    await vi.waitFor(() => expect(send).toBeEnabled());
    fireEvent.click(send);
    const sending = await within(form).findByText('Sending…');

    // React resets a form after its action, sometimes only once "Sending…"
    // shows.
    sending.closest('form')?.reset();

    expect(await within(form).findByRole('link')).toBeInTheDocument();
  });

  it('keepsSendDisabled_whenTheNewTokenAccountRentFails', async () => {
    resetTokens({ [RECIPIENT]: [] });
    server.use(
      failRpcMethod(RPC_URLS.devnet, 'getMinimumBalanceForRentExemption'),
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

  it('keepsTheTokenPickedWithItsResult_afterSendingTheWholeBalance', async () => {
    const form = await openUsdcForm();

    fillTransfer(form, RECIPIENT, '12.5');
    const send = within(form).getByRole('button', { name: 'Send' });
    await vi.waitFor(() => expect(send).toBeEnabled());
    fireEvent.click(send);
    await within(usdcRow()).findByText('0 USDC');

    expect(await within(form).findByRole('link')).toBeInTheDocument();
    expect(assetPicker()).toHaveDisplayValue('USDC');
    pickAsset('SOL');
    expect(
      within(assetPicker()).queryByRole('option', { name: 'USDC' }),
    ).not.toBeInTheDocument();
  });

  it('linksTheTransfer_whenItsConfirmationConnectionDrops', async () => {
    server.use(
      ws
        .link(RPC_URLS.devnet.replace(/^http/, 'ws'))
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

  it('hidesTheResult_whenTheNetworkChanges', async () => {
    const form = await openUsdcForm();
    fillTransfer(form, RECIPIENT, '2.5');
    const send = within(form).getByRole('button', { name: 'Send' });
    await vi.waitFor(() => expect(send).toBeEnabled());
    fireEvent.click(send);
    expect(await within(form).findByRole('link')).toBeInTheDocument();

    fireEvent.change(screen.getByRole('combobox', { name: 'Network' }), {
      target: { value: 'testnet' },
    });

    await screen.findByText('1.5 SOL (testnet)');
    expect(within(sendSection()).queryByRole('link')).not.toBeInTheDocument();
  });

  it('picksSol_whenTheNetworkChanges', async () => {
    await openUsdcForm();

    fireEvent.change(screen.getByRole('combobox', { name: 'Network' }), {
      target: { value: 'testnet' },
    });

    await screen.findByText('1.5 SOL (testnet)');
    // Testnet has a USDC account at the same address; once it loads, the
    // devnet pick must not come back. The new network's wallet client starts
    // out pending, so the dashboard mounts a new Send form.
    await vi.waitFor(() => expect(usdcRow()).toBeInTheDocument());
    expect(assetPicker()).toHaveValue('SOL');
  });

  it('locksTheAssetPicker_whileSending', async () => {
    const form = await openUsdcForm();
    fillTransfer(form, RECIPIENT, '2.5');
    const send = within(form).getByRole('button', { name: 'Send' });
    await vi.waitFor(() => expect(send).toBeEnabled());

    fireEvent.click(send);

    await within(form).findByText('Sending…');
    expect(assetPicker()).toBeDisabled();
  });

  it('startsWithAnEmptyForm_whenAnotherAssetIsPickedAndBack', async () => {
    const form = await openUsdcForm();
    fillTransfer(form, RECIPIENT, '2.5');

    pickAsset('SOL');
    pickAsset('USDC');

    expect(
      within(sendSection()).getByRole('textbox', { name: 'Recipient address' }),
    ).toHaveValue('');
  });

  it('keepsFocusOnTheAssetPicker_whenAnotherAssetIsPicked', async () => {
    await openUsdcForm();

    assetPicker().focus();
    pickAsset('SOL');

    expect(assetPicker()).toHaveFocus();
    expect(assetPicker()).toHaveValue('SOL');
  });
});
