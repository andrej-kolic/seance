// First: it sets up the mocked RPC, which must start before Kit loads.
import {
  addFakeWallet,
  connect,
  setUpWalletPage,
  walletKey,
} from '../../../../test/wallet-page-setup';
import { screen, within } from '@testing-library/react';
import { http } from 'msw';
import { resetTokens } from '@repo/core/mocks/handlers';
import { renderAt } from '../../../app/__test__/render-at';
import { RPC_URLS, server } from '../../../../test/rpc-server';
import usdcLogo from '../../../features/account/token-logos/usdc.svg';

setUpWalletPage();

const USDC_MINT = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';
const OTHER_MINT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB';

// Leaves every devnet request for the tokens unanswered, so what shows while
// they load stays on screen.
function holdTokens() {
  server.use(
    http.post(RPC_URLS.devnet, async ({ request }) => {
      const body: unknown = await request.clone().json();
      if (typeof body !== 'object' || body === null) return undefined;
      if (!('method' in body) || body.method !== 'getTokenAccountsByOwner')
        return undefined;
      return new Promise<never>(() => {});
    }),
  );
}

describe('/tokens', () => {
  it('asksToConnect_whenNoWalletIsConnected', async () => {
    renderAt('/tokens');

    expect(
      await screen.findByText(/Connect a wallet with the Connect button/),
    ).toBeInTheDocument();
  });

  it('showsEachTokensLogoNameAndAmount_underATokenAndAmountHeader', async () => {
    resetTokens({
      [walletKey().address]: [
        { mint: OTHER_MINT, amount: 0n, decimals: 9 },
        { mint: USDC_MINT, amount: 12_500_000n, decimals: 6 },
      ],
    });
    addFakeWallet();
    renderAt('/tokens');
    await connect();

    const table = within(await screen.findByRole('table', { busy: false }));
    const [head, body] = table.getAllByRole('rowgroup');
    if (!head || !body) throw new Error('Expected a table head and body');

    expect(head).toHaveTextContent('TokenAmount');
    const [usdc, other] = within(body).getAllByRole('row');
    expect(usdc).toHaveTextContent('USD Coin12.5 USDC');
    expect(usdc?.querySelector('img')).toHaveAttribute('src', usdcLogo);
    // The unknown token's logo is the letter E, the first of its mint.
    expect(other).toHaveTextContent(/^EEs9v…wNYB0$/);
    expect(
      within(body).getByRole('link', { name: 'Es9v…wNYB' }),
    ).toHaveAttribute(
      'href',
      `https://explorer.solana.com/address/${OTHER_MINT}?cluster=devnet`,
    );
  });

  it('showsAHeaderAnd5GreyRows_whileTheTokensLoad', async () => {
    holdTokens();
    addFakeWallet();
    renderAt('/tokens');
    await connect();

    const table = within(
      await screen.findByRole('table', { name: 'Loading tokens', busy: true }),
    );
    const [head, body] = table.getAllByRole('rowgroup');
    if (!head || !body) throw new Error('Expected a table head and body');

    expect(head).toHaveTextContent('TokenAmount');
    expect(within(body).getAllByRole('row')).toHaveLength(5);
  });

  it('saysNoSplTokensYet_whenAccountHasNone', async () => {
    resetTokens({ [walletKey().address]: [] });
    addFakeWallet();
    renderAt('/tokens');
    await connect();

    expect(await screen.findByText('No SPL tokens yet.')).toBeInTheDocument();
  });
});
