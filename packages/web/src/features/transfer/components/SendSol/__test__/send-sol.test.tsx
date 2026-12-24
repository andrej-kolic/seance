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
  resetTransactions,
  tokenAccountAddress,
} from '@repo/core/mocks/handlers';
import { renderAt } from '../../../../../app/__test__/render-at';

setUpWalletPage();

const USDC_MINT = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';
const RECIPIENT = 'GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp';

// The dashboard's Send section; it starts with SOL picked.
function sendSection() {
  return screen.getByRole('region', { name: 'Send' });
}

async function fillTransfer(recipient: string, amount: string) {
  const section = within(await screen.findByRole('region', { name: 'Send' }));
  fireEvent.change(
    await section.findByRole('textbox', { name: 'Recipient address' }),
    { target: { value: recipient } },
  );
  fireEvent.change(section.getByRole('textbox', { name: 'Amount in SOL' }), {
    target: { value: amount },
  });
}

// Clicks Send once the recipient check enables it.
async function clickSend() {
  const send = within(sendSection()).getByRole('button', { name: 'Send' });
  await vi.waitFor(() => expect(send).toBeEnabled());
  fireEvent.click(send);
}

describe('dashboard send SOL', () => {
  it('showsFeeAndLinkedSignatureAndNewBalance_whenWalletSendsSol', async () => {
    addFakeWallet();
    renderAt('/');
    await connect();
    await screen.findByText('1.5 SOL (devnet)');

    await fillTransfer(RECIPIENT, '0.25');
    expect(
      await within(sendSection()).findByText('Network fee: 0.000005 SOL'),
    ).toBeInTheDocument();
    await clickSend();

    const link = await within(sendSection()).findByRole('link');
    expect(within(sendSection()).getByRole('status')).toHaveTextContent(
      /^Sent/,
    );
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

  it('hidesTheResult_whenTheNetworkChanges', async () => {
    addFakeWallet();
    renderAt('/');
    await connect();
    await screen.findByText('1.5 SOL (devnet)');
    await fillTransfer(RECIPIENT, '0.25');
    await clickSend();
    expect(await within(sendSection()).findByRole('link')).toBeInTheDocument();

    fireEvent.change(screen.getByRole('combobox', { name: 'Network' }), {
      target: { value: 'testnet' },
    });

    await screen.findByText('1.5 SOL (testnet)');
    expect(within(sendSection()).queryByRole('link')).not.toBeInTheDocument();
  });

  it('clearsAmountAndDisablesSend_afterSendSucceeds', async () => {
    addFakeWallet();
    renderAt('/');
    await connect();
    await screen.findByText('1.5 SOL (devnet)');

    await fillTransfer(RECIPIENT, '0.25');
    await clickSend();
    expect(await within(sendSection()).findByRole('link')).toBeInTheDocument();

    expect(
      within(sendSection()).getByRole('textbox', { name: 'Amount in SOL' }),
    ).toHaveValue('');
    expect(
      within(sendSection()).getByRole('button', { name: 'Send' }),
    ).toBeDisabled();
  });

  it('hidesTheResult_whenAFieldChangesAfterASend', async () => {
    addFakeWallet();
    renderAt('/');
    await connect();
    await screen.findByText('1.5 SOL (devnet)');
    await fillTransfer(RECIPIENT, '0.25');
    await clickSend();
    expect(await within(sendSection()).findByRole('link')).toBeInTheDocument();

    fireEvent.change(
      within(sendSection()).getByRole('textbox', { name: 'Amount in SOL' }),
      { target: { value: '0.1' } },
    );

    expect(within(sendSection()).getByRole('status')).toBeEmptyDOMElement();
  });

  it('saysNotEnoughSolAndDisablesSend_whenAmountAndFeeExceedBalance', async () => {
    resetBalances({ [walletKey().address]: 250_000_000n });
    addFakeWallet();
    renderAt('/');
    await connect();
    await screen.findByText('0.25 SOL (devnet)');

    await fillTransfer(RECIPIENT, '0.25');

    expect(await within(sendSection()).findByRole('alert')).toHaveTextContent(
      'Not enough SOL for this amount and the network fee.',
    );
    expect(
      within(sendSection()).getByRole('button', { name: 'Send' }),
    ).toBeDisabled();
    await fillTransfer(RECIPIENT, '0.2');
    expect(within(sendSection()).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('asksToOpenTheAccount_whenRecipientIsEmptyAndAmountIsBelowTheMinimum', async () => {
    resetBalances({ [RECIPIENT]: 0n });
    addFakeWallet();
    renderAt('/');
    await connect();

    await fillTransfer(RECIPIENT, '0.0005');

    expect(await within(sendSection()).findByRole('alert')).toHaveTextContent(
      "The recipient's account is empty: send at least 0.00089088 SOL to open it.",
    );
    expect(
      within(sendSection()).getByRole('button', { name: 'Send' }),
    ).toBeDisabled();
  });

  it('keepsSendDisabled_whileTheNewRecipientIsChecked', async () => {
    const emptyRecipient = 'So11111111111111111111111111111111111111112';
    resetBalances({ [emptyRecipient]: 0n });
    addFakeWallet();
    renderAt('/');
    await connect();
    await fillTransfer(emptyRecipient, '0.0005');
    await within(sendSection()).findByRole('alert');

    // RECIPIENT holds 1.5 SOL, but until the check loads, the form can't
    // tell whether 0.0005 SOL would leave it below the minimum.
    await fillTransfer(RECIPIENT, '0.0005');

    const send = within(sendSection()).getByRole('button', { name: 'Send' });
    const status = within(sendSection()).getByRole('status');
    expect(within(sendSection()).queryByRole('alert')).not.toBeInTheDocument();
    expect(status).toHaveTextContent("Checking the recipient's address…");
    expect(send).toBeDisabled();
    await vi.waitFor(() => expect(send).toBeEnabled());
    expect(status).toBeEmptyDOMElement();
  });

  it('keepsSendDisabledUntilTheAddressIsTicked_whenRecipientWasNeverUsed', async () => {
    resetBalances({ [RECIPIENT]: 0n });
    resetTransactions({ [RECIPIENT]: [] });
    addFakeWallet();
    renderAt('/');
    await connect();

    await fillTransfer(RECIPIENT, '0.25');

    const send = within(sendSection()).getByRole('button', { name: 'Send' });
    expect(send).toBeDisabled();
    expect(await within(sendSection()).findByRole('alert')).toHaveTextContent(
      'This address has no SOL and no transactions. If it is mistyped, no one can ever use the SOL you send to it.',
    );
    expect(send).toBeDisabled();
    fireEvent.click(
      within(sendSection()).getByRole('checkbox', {
        name: 'I checked the address',
      }),
    );
    await vi.waitFor(() => expect(send).toBeEnabled());
  });

  it('asksToCheckAgain_whenTheRecipientChangesAfterTheTick', async () => {
    const otherUnused = 'So11111111111111111111111111111111111111112';
    resetBalances({ [RECIPIENT]: 0n, [otherUnused]: 0n });
    resetTransactions({ [RECIPIENT]: [], [otherUnused]: [] });
    addFakeWallet();
    renderAt('/');
    await connect();
    await fillTransfer(RECIPIENT, '0.25');
    const checkbox = { name: 'I checked the address' };
    fireEvent.click(
      await within(sendSection()).findByRole('checkbox', checkbox),
    );

    await fillTransfer(otherUnused, '0.25');

    expect(
      await within(sendSection()).findByRole('checkbox', checkbox),
    ).not.toBeChecked();
    expect(
      within(sendSection()).getByRole('button', { name: 'Send' }),
    ).toBeDisabled();
  });

  it('showsNoWarning_whenRecipientHasNoSolButPastTransactions', async () => {
    resetBalances({ [RECIPIENT]: 0n });
    addFakeWallet();
    renderAt('/');
    await connect();

    await fillTransfer(RECIPIENT, '0.25');

    const send = within(sendSection()).getByRole('button', { name: 'Send' });
    await vi.waitFor(() => expect(send).toBeEnabled());
    expect(within(sendSection()).queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each(['getAccountInfo', 'getSignaturesForAddress'] as const)(
    'keepsSendDisabled_whenTheRecipientChecks_%s_Fails',
    async (method) => {
      resetBalances({ [RECIPIENT]: 0n });
      addFakeWallet();
      renderAt('/');
      await connect();
      await screen.findByText('1.5 SOL (devnet)');
      server.use(failRpcMethod(RPC_URLS.devnet, method));

      await fillTransfer(RECIPIENT, '0.25');

      expect(await within(sendSection()).findByRole('alert')).toHaveTextContent(
        "Could not check the recipient's address.",
      );
      expect(
        within(sendSection()).getByRole('button', { name: 'Send' }),
      ).toBeDisabled();
    },
  );

  it('refusesAndDisablesSend_whenRecipientIsNotAWallet', async () => {
    addFakeWallet();
    renderAt('/');
    await connect();
    // The mocked RPC knows a token account once the page listed its tokens.
    await within(sendSection()).findByRole('option', { name: 'USDC' });

    await fillTransfer(
      await tokenAccountAddress(walletKey().address, USDC_MINT),
      '0.25',
    );

    expect(await within(sendSection()).findByRole('alert')).toHaveTextContent(
      "This address is not a wallet, such as a token or a program: SOL sent to it could be lost for good. Paste the wallet's address.",
    );
    expect(
      within(sendSection()).getByRole('button', { name: 'Send' }),
    ).toBeDisabled();
  });

  it('locksTheAssetPicker_whileSending', async () => {
    addFakeWallet();
    renderAt('/');
    await connect();
    await screen.findByText('1.5 SOL (devnet)');
    await fillTransfer(RECIPIENT, '0.25');

    await clickSend();

    await within(sendSection()).findByText('Sending…');
    expect(
      within(sendSection()).getByRole('combobox', { name: 'Asset' }),
    ).toBeDisabled();
  });

  it('locksTheFields_whileSending', async () => {
    addFakeWallet();
    renderAt('/');
    await connect();
    await screen.findByText('1.5 SOL (devnet)');
    await fillTransfer(RECIPIENT, '0.25');

    await clickSend();

    await within(sendSection()).findByText('Sending…');
    expect(
      within(sendSection()).getByRole('textbox', { name: 'Recipient address' }),
    ).toBeDisabled();
    expect(
      within(sendSection()).getByRole('textbox', { name: 'Amount in SOL' }),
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
      renderAt('/');
      await connect();

      // Types one character at a time and lets the page update in between, as
      // real typing does. Each pause is a 0 ms timer, far below the 300 ms
      // the fee waits for.
      for (const typed of ['0', '0.', '0.2', '0.25']) {
        await fillTransfer(RECIPIENT, typed);
        await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
      }

      expect(
        await within(sendSection()).findByText('Network fee: 0.000005 SOL'),
      ).toBeInTheDocument();
      expect(feeRequests).toHaveLength(1);
    } finally {
      server.events.removeListener('request:start', countFeeRequests);
    }
  });

  it('disablesSendButton_untilAddressIsValidAndAmountAboveZero', async () => {
    addFakeWallet();
    renderAt('/');
    await connect();
    const send = within(
      await screen.findByRole('region', { name: 'Send' }),
    ).getByRole('button', { name: 'Send' });

    expect(send).toBeDisabled();
    await fillTransfer('not-an-address', '1');
    expect(send).toBeDisabled();
    await fillTransfer(RECIPIENT, '0');
    expect(send).toBeDisabled();
    await fillTransfer(RECIPIENT, '0.0000000001');
    expect(send).toBeDisabled();
    await fillTransfer(RECIPIENT, '1');
    await vi.waitFor(() => expect(send).toBeEnabled());
  });

  it('showsWhyAndKeepsBalance_whenWalletRefusesToSignTransfer', async () => {
    addFakeWallet({ refuseSign: true });
    renderAt('/');
    await connect();
    await screen.findByText('1.5 SOL (devnet)');

    await fillTransfer(RECIPIENT, '0.25');
    await clickSend();

    expect(await within(sendSection()).findByRole('alert')).toHaveTextContent(
      'Could not send: User rejected the request.',
    );
    expect(screen.getByText('1.5 SOL (devnet)')).toBeInTheDocument();
  });

  it('showsWhyAndKeepsBalance_whenSendFails', async () => {
    server.use(failRpcMethod(RPC_URLS.devnet, 'sendTransaction'));
    addFakeWallet();
    renderAt('/');
    await connect();
    await screen.findByText('1.5 SOL (devnet)');

    await fillTransfer(RECIPIENT, '0.25');
    await clickSend();

    expect(await within(sendSection()).findByRole('alert')).toHaveTextContent(
      'Could not send: HTTP error (500): Internal Server Error',
    );
    expect(screen.getByText('1.5 SOL (devnet)')).toBeInTheDocument();
  });

  it('linksTransferThatLanded_whenItsConfirmationConnectionDrops', async () => {
    server.use(
      ws
        .link(RPC_URLS.devnet.replace(/^http/, 'ws'))
        .addEventListener('connection', ({ client }) => {
          client.addEventListener('message', () => {
            client.close(1011, 'Service unavailable');
          });
        }),
    );
    addFakeWallet();
    renderAt('/');
    await connect();
    await screen.findByText('1.5 SOL (devnet)');

    await fillTransfer(RECIPIENT, '0.25');
    await clickSend();

    const alert = await within(sendSection()).findByRole('alert');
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

  it('showsTheResult_whenTheFormResetsWhileSending', async () => {
    addFakeWallet();
    renderAt('/');
    await connect();
    await screen.findByText('1.5 SOL (devnet)');
    await fillTransfer(RECIPIENT, '0.25');
    await clickSend();
    const sending = await within(sendSection()).findByText('Sending…');

    // React resets a form after its action, sometimes only once "Sending…"
    // shows.
    sending.closest('form')?.reset();

    expect(await within(sendSection()).findByRole('link')).toBeInTheDocument();
    expect(within(sendSection()).getByRole('status')).toHaveTextContent(
      /^Sent/,
    );
  });

  it('saysFeeIsUnknown_whenFeeFailsToLoad', async () => {
    server.use(failRpcMethod(RPC_URLS.devnet, 'getFeeForMessage'));
    addFakeWallet();
    renderAt('/');
    await connect();

    await fillTransfer(RECIPIENT, '0.25');

    expect(
      await within(sendSection()).findByText(
        'Could not estimate the network fee.',
      ),
    ).toBeInTheDocument();
  });

  it('disablesSendButton_whenAccountCannotSignTransactions', async () => {
    addFakeWallet({ canSignTransactions: false });
    renderAt('/');
    await connect();

    await fillTransfer(RECIPIENT, '1');

    expect(
      within(sendSection()).getByRole('button', {
        name: 'Wallet cannot send transactions',
      }),
    ).toBeDisabled();
  });
});
