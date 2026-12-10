// First: it sets up the mocked RPC, which must start before Kit loads.
import {
  addFakeWallet,
  connect,
  setUpWalletPage,
  walletKey,
} from '../../../../../../test/wallet-page-setup';
import { server } from '../../../../../../test/rpc-server';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { ws } from 'msw';
import { failRpcMethod, resetBalances } from '@repo/core/mocks/handlers';
import { renderAt } from '../../../../../app/__test__/render-at';
import { rpcUrls } from '../../../../../config/rpc';

setUpWalletPage();

const RECIPIENT = 'GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp';

function sendDialog() {
  return screen.getByRole('dialog', { name: 'Send SOL' });
}

async function openSendSol() {
  fireEvent.click(await screen.findByRole('button', { name: 'Send SOL' }));
  return sendDialog();
}

async function fillTransfer(recipient: string, amount: string) {
  const dialog =
    screen.queryByRole('dialog', { name: 'Send SOL' }) ?? (await openSendSol());
  fireEvent.change(
    within(dialog).getByRole('textbox', { name: 'Recipient address' }),
    { target: { value: recipient } },
  );
  fireEvent.change(
    within(dialog).getByRole('textbox', { name: 'Amount in SOL' }),
    {
      target: { value: amount },
    },
  );
}

describe('/wallet send SOL', () => {
  it('showsFeeAndLinkedSignatureAndNewBalance_whenWalletSendsSol', async () => {
    addFakeWallet();
    renderAt('/wallet');
    await connect();
    await screen.findByText('1.5 SOL (devnet)');

    await fillTransfer(RECIPIENT, '0.25');
    expect(
      await within(sendDialog()).findByText('Network fee: 0.000005 SOL'),
    ).toBeInTheDocument();
    fireEvent.click(within(sendDialog()).getByRole('button', { name: 'Send' }));

    const link = await within(sendDialog()).findByRole('link');
    expect(within(sendDialog()).getByRole('status')).toHaveTextContent(/^Sent/);
    const signature = link.getAttribute('title') ?? '';
    expect(link).toHaveAttribute(
      'href',
      `https://explorer.solana.com/tx/${signature}?cluster=devnet`,
    );
    expect(
      await screen.findByText('1.249995 SOL (devnet)'),
    ).toBeInTheDocument();
    const transactions = screen.getByRole('region', {
      name: 'Recent transactions',
    });
    expect(
      await within(transactions).findByTitle(signature),
    ).toBeInTheDocument();
  });

  it('closesTheDialog_whenTheNetworkChanges', async () => {
    addFakeWallet();
    renderAt('/wallet');
    await connect();
    await screen.findByText('1.5 SOL (devnet)');
    await fillTransfer(RECIPIENT, '0.25');
    fireEvent.click(within(sendDialog()).getByRole('button', { name: 'Send' }));
    expect(await within(sendDialog()).findByRole('link')).toBeInTheDocument();

    fireEvent.change(screen.getByRole('combobox', { name: 'Network' }), {
      target: { value: 'testnet' },
    });

    await screen.findByText('1.5 SOL (testnet)');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('clearsAmountAndDisablesSend_afterSendSucceeds', async () => {
    addFakeWallet();
    renderAt('/wallet');
    await connect();
    await screen.findByText('1.5 SOL (devnet)');

    await fillTransfer(RECIPIENT, '0.25');
    fireEvent.click(within(sendDialog()).getByRole('button', { name: 'Send' }));
    expect(await within(sendDialog()).findByRole('link')).toBeInTheDocument();

    expect(
      within(sendDialog()).getByRole('textbox', { name: 'Amount in SOL' }),
    ).toHaveValue('');
    expect(
      within(sendDialog()).getByRole('button', { name: 'Send' }),
    ).toBeDisabled();
  });

  it('hidesTheResult_whenAFieldChangesAfterASend', async () => {
    addFakeWallet();
    renderAt('/wallet');
    await connect();
    await screen.findByText('1.5 SOL (devnet)');
    await fillTransfer(RECIPIENT, '0.25');
    fireEvent.click(within(sendDialog()).getByRole('button', { name: 'Send' }));
    expect(await within(sendDialog()).findByRole('link')).toBeInTheDocument();

    fireEvent.change(
      within(sendDialog()).getByRole('textbox', { name: 'Amount in SOL' }),
      { target: { value: '0.1' } },
    );

    expect(within(sendDialog()).getByRole('status')).toBeEmptyDOMElement();
  });

  it('saysNotEnoughSolAndDisablesSend_whenAmountAndFeeExceedBalance', async () => {
    resetBalances({ [walletKey().address]: 250_000_000n });
    addFakeWallet();
    renderAt('/wallet');
    await connect();
    await screen.findByText('0.25 SOL (devnet)');

    await fillTransfer(RECIPIENT, '0.25');

    expect(await within(sendDialog()).findByRole('alert')).toHaveTextContent(
      'Not enough SOL for this amount and the network fee.',
    );
    expect(
      within(sendDialog()).getByRole('button', { name: 'Send' }),
    ).toBeDisabled();
    await fillTransfer(RECIPIENT, '0.2');
    expect(within(sendDialog()).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('asksToOpenTheAccount_whenRecipientIsEmptyAndAmountIsBelowTheMinimum', async () => {
    resetBalances({ [RECIPIENT]: 0n });
    addFakeWallet();
    renderAt('/wallet');
    await connect();

    await fillTransfer(RECIPIENT, '0.0005');

    expect(await within(sendDialog()).findByRole('alert')).toHaveTextContent(
      "The recipient's account is empty: send at least 0.00089088 SOL to open it.",
    );
    expect(
      within(sendDialog()).getByRole('button', { name: 'Send' }),
    ).toBeDisabled();
  });

  it('keepsSendDisabled_whileTheNewRecipientsBalanceLoads', async () => {
    const emptyRecipient = 'So11111111111111111111111111111111111111112';
    resetBalances({ [emptyRecipient]: 0n });
    addFakeWallet();
    renderAt('/wallet');
    await connect();
    await fillTransfer(emptyRecipient, '0.0005');
    await within(sendDialog()).findByRole('alert');

    // RECIPIENT holds 1.5 SOL, but until its balance loads, the form can't
    // tell whether 0.0005 SOL would leave it below the minimum.
    await fillTransfer(RECIPIENT, '0.0005');

    const send = within(sendDialog()).getByRole('button', { name: 'Send' });
    expect(within(sendDialog()).queryByRole('alert')).not.toBeInTheDocument();
    expect(send).toBeDisabled();
    await vi.waitFor(() => expect(send).toBeEnabled());
  });

  it('enablesSend_whenTheRecipientsBalanceFailsToLoad', async () => {
    const emptyRecipient = 'So11111111111111111111111111111111111111112';
    resetBalances({ [emptyRecipient]: 0n });
    addFakeWallet();
    renderAt('/wallet');
    await connect();
    // The alert shows that the minimum has loaded, so the form waits for the
    // recipient's balance below.
    await fillTransfer(emptyRecipient, '0.0005');
    await within(sendDialog()).findByRole('alert');
    server.use(failRpcMethod(rpcUrls.devnet, 'getBalance'));

    await fillTransfer(RECIPIENT, '0.0005');

    const send = within(sendDialog()).getByRole('button', { name: 'Send' });
    expect(send).toBeDisabled();
    await vi.waitFor(() => expect(send).toBeEnabled());
  });

  it('keepsTheDialogOpen_whileSending', async () => {
    addFakeWallet();
    renderAt('/wallet');
    await connect();
    await screen.findByText('1.5 SOL (devnet)');
    await fillTransfer(RECIPIENT, '0.25');

    fireEvent.click(within(sendDialog()).getByRole('button', { name: 'Send' }));

    await within(sendDialog()).findByText('Sending…');
    expect(
      within(sendDialog()).getByRole('button', { name: 'Close' }),
    ).toBeDisabled();
    const cancel = new Event('cancel', { cancelable: true });
    sendDialog().dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
  });

  it('locksTheFields_whileSending', async () => {
    addFakeWallet();
    renderAt('/wallet');
    await connect();
    await screen.findByText('1.5 SOL (devnet)');
    await fillTransfer(RECIPIENT, '0.25');

    fireEvent.click(within(sendDialog()).getByRole('button', { name: 'Send' }));

    await within(sendDialog()).findByText('Sending…');
    expect(
      within(sendDialog()).getByRole('textbox', { name: 'Recipient address' }),
    ).toBeDisabled();
    expect(
      within(sendDialog()).getByRole('textbox', { name: 'Amount in SOL' }),
    ).toBeDisabled();
  });

  it('asksForTheFeeOnce_whenAmountIsTypedKeyByKey', async () => {
    // Counts fee lookups by their first request, getLatestBlockhash. The
    // getFeeForMessage request comes later and may miss the check below.
    const feeRequests: string[] = [];
    const countFeeRequests = ({ request }: { request: Request }) => {
      void request
        .clone()
        .json()
        .then((body: unknown) => {
          if (
            typeof body === 'object' &&
            body !== null &&
            'method' in body &&
            body.method === 'getLatestBlockhash'
          )
            feeRequests.push(request.url);
        });
    };
    server.events.on('request:start', countFeeRequests);
    try {
      addFakeWallet();
      renderAt('/wallet');
      await connect();

      // Types one character at a time and lets the page update in between, as
      // real typing does. Each pause is a 0 ms timer, far below the 300 ms
      // the fee waits for.
      for (const typed of ['0', '0.', '0.2', '0.25']) {
        await fillTransfer(RECIPIENT, typed);
        await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
      }

      expect(
        await within(sendDialog()).findByText('Network fee: 0.000005 SOL'),
      ).toBeInTheDocument();
      expect(feeRequests).toHaveLength(1);
    } finally {
      server.events.removeListener('request:start', countFeeRequests);
    }
  });

  it('disablesSendButton_untilAddressIsValidAndAmountAboveZero', async () => {
    addFakeWallet();
    renderAt('/wallet');
    await connect();
    const send = within(await openSendSol()).getByRole('button', {
      name: 'Send',
    });

    expect(send).toBeDisabled();
    await fillTransfer('not-an-address', '1');
    expect(send).toBeDisabled();
    await fillTransfer(RECIPIENT, '0');
    expect(send).toBeDisabled();
    await fillTransfer(RECIPIENT, '0.0000000001');
    expect(send).toBeDisabled();
    await fillTransfer(RECIPIENT, '1');
    expect(send).toBeEnabled();
  });

  it('showsWhyAndKeepsBalance_whenWalletRefusesToSignTransfer', async () => {
    addFakeWallet({ refuseSign: true });
    renderAt('/wallet');
    await connect();
    await screen.findByText('1.5 SOL (devnet)');

    await fillTransfer(RECIPIENT, '0.25');
    fireEvent.click(within(sendDialog()).getByRole('button', { name: 'Send' }));

    expect(await within(sendDialog()).findByRole('alert')).toHaveTextContent(
      'Could not send: User rejected the request.',
    );
    expect(screen.getByText('1.5 SOL (devnet)')).toBeInTheDocument();
  });

  it('showsWhyAndKeepsBalance_whenSendFails', async () => {
    server.use(failRpcMethod(rpcUrls.devnet, 'sendTransaction'));
    addFakeWallet();
    renderAt('/wallet');
    await connect();
    await screen.findByText('1.5 SOL (devnet)');

    await fillTransfer(RECIPIENT, '0.25');
    fireEvent.click(within(sendDialog()).getByRole('button', { name: 'Send' }));

    expect(await within(sendDialog()).findByRole('alert')).toHaveTextContent(
      'Could not send: HTTP error (500): Internal Server Error',
    );
    expect(screen.getByText('1.5 SOL (devnet)')).toBeInTheDocument();
  });

  it('linksTransferThatLanded_whenItsConfirmationConnectionDrops', async () => {
    server.use(
      ws
        .link(rpcUrls.devnet.replace(/^http/, 'ws'))
        .addEventListener('connection', ({ client }) => {
          client.addEventListener('message', () => {
            client.close(1011, 'Service unavailable');
          });
        }),
    );
    addFakeWallet();
    renderAt('/wallet');
    await connect();
    await screen.findByText('1.5 SOL (devnet)');

    await fillTransfer(RECIPIENT, '0.25');
    fireEvent.click(within(sendDialog()).getByRole('button', { name: 'Send' }));

    const alert = await within(sendDialog()).findByRole('alert');
    expect(alert).toHaveTextContent(
      /^Could not confirm the transfer \(.+\)\. It may still land: check .+ before sending again\.$/,
    );
    const link = within(alert).getByRole('link');
    expect(link).toHaveAttribute(
      'href',
      `https://explorer.solana.com/tx/${link.getAttribute('title') ?? ''}?cluster=devnet`,
    );
    expect(
      await screen.findByText('1.249995 SOL (devnet)'),
    ).toBeInTheDocument();
  });

  it('saysFeeIsUnknown_whenFeeFailsToLoad', async () => {
    server.use(failRpcMethod(rpcUrls.devnet, 'getFeeForMessage'));
    addFakeWallet();
    renderAt('/wallet');
    await connect();

    await fillTransfer(RECIPIENT, '0.25');

    expect(
      await within(sendDialog()).findByText(
        'Could not estimate the network fee.',
      ),
    ).toBeInTheDocument();
  });

  it('disablesSendButton_whenAccountCannotSignTransactions', async () => {
    addFakeWallet({ canSignTransactions: false });
    renderAt('/wallet');
    await connect();

    await fillTransfer(RECIPIENT, '1');

    expect(
      within(sendDialog()).getByRole('button', {
        name: 'Wallet cannot send transactions',
      }),
    ).toBeDisabled();
  });
});
