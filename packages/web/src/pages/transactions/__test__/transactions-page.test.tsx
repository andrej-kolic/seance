// First: it sets up the mocked RPC, which must start before Kit loads.
import {
  addFakeWallet,
  connect,
  setUpWalletPage,
  walletKey,
} from '../../../../test/wallet-page-setup';
import { fireEvent, screen, within } from '@testing-library/react';
import { getBase58Decoder } from '@solana/kit';
import { http } from 'msw';
import { resetTransactions } from '@repo/core/mocks/handlers';
import { renderAt } from '../../../app/__test__/render-at';
import { RPC_URLS, server } from '../../../../test/rpc-server';

setUpWalletPage();

const COUNTERPARTY = 'GDDMwNyyx8uB6zrqwBFHjLLG3TBYk2F8Az4yrQC5RzMp';

// A distinct valid signature for each `index`: 64 bytes of it in base58.
function signatureNumber(index: number) {
  return getBase58Decoder().decode(new Uint8Array(64).fill(index));
}

// `count` SOL sends, newest first, one minute apart.
function sends(count: number) {
  return Array.from({ length: count }, (_, at) => ({
    signature: signatureNumber(at + 1),
    blockTime: 1_764_756_000 - at * 60,
    transfer: {
      direction: 'sent' as const,
      amount: 4_100_000n,
      counterparty: COUNTERPARTY,
    },
  }));
}

// Leaves every devnet request for `method` unanswered, so what shows while it
// loads stays on screen.
function holdRpcMethod(method: string) {
  server.use(
    http.post(RPC_URLS.devnet, async ({ request }) => {
      const body: unknown = await request.clone().json();
      if (typeof body !== 'object' || body === null) return undefined;
      if (!('method' in body) || body.method !== method) return undefined;
      return new Promise<never>(() => {});
    }),
  );
}

async function bodyRows() {
  const table = await screen.findByRole('table', { busy: false });
  const [, body] = within(table).getAllByRole('rowgroup');
  if (!body) throw new Error('Expected a table body');
  return within(body).getAllByRole('row');
}

describe('/transactions', () => {
  it('asksToConnect_whenNoWalletIsConnected', async () => {
    renderAt('/transactions');

    expect(
      await screen.findByText(/Connect a wallet with the Connect button/),
    ).toBeInTheDocument();
  });

  it('showsEachTransactionsActionAmountStatusAndSignature', async () => {
    resetTransactions({ [walletKey().address]: sends(1) });
    addFakeWallet();
    renderAt('/transactions');
    await connect();

    const [row] = await bodyRows();
    if (!row) throw new Error('Expected a row');

    expect(await within(row).findByText('-0.0041 SOL')).toBeInTheDocument();
    expect(row).toHaveTextContent('Sent SOL');
    expect(row).toHaveTextContent('Success');
    expect(within(row).getByTitle(signatureNumber(1))).toBeInTheDocument();
    expect(
      within(row).getByRole('button', { name: 'Copy signature' }),
    ).toBeInTheDocument();
    expect(
      within(row).getByRole('link', { name: 'Open in Explorer' }),
    ).toHaveAttribute(
      'href',
      `https://explorer.solana.com/tx/${signatureNumber(1)}?cluster=devnet`,
    );
  });

  it('showsAHeaderAndGreyRows_whileTheFirstPageLoads', async () => {
    holdRpcMethod('getSignaturesForAddress');
    addFakeWallet();
    renderAt('/transactions');
    await connect();

    const table = await screen.findByRole('table', {
      name: 'Loading transactions',
      busy: true,
    });

    expect(
      within(table).getByRole('columnheader', { name: 'Amount' }),
    ).toBeInTheDocument();
  });

  it('showsGreyBarsNotTransaction_whileARowsDetailsLoad', async () => {
    resetTransactions({ [walletKey().address]: sends(1) });
    holdRpcMethod('getTransaction');
    addFakeWallet();
    renderAt('/transactions');
    await connect();

    const [row] = await bodyRows();

    expect(row).toHaveAttribute('aria-busy', 'true');
    expect(row).toHaveTextContent('Loading');
    expect(row).not.toHaveTextContent('Transaction');
  });

  it('addsTheNext5Rows_whenLoadMoreIsClicked_andHidesItAtTheEnd', async () => {
    resetTransactions({ [walletKey().address]: sends(7) });
    addFakeWallet();
    renderAt('/transactions');
    await connect();
    expect(await bodyRows()).toHaveLength(5);

    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));

    expect(await screen.findByTitle(signatureNumber(7))).toBeInTheDocument();
    expect(await bodyRows()).toHaveLength(7);
    expect(
      screen.queryByRole('button', { name: 'Load more' }),
    ).not.toBeInTheDocument();
  });
});
