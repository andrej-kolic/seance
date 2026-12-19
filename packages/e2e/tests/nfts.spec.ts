import { failRpcMethod, resetNfts } from '@repo/core/mocks/handlers';
import { expect, test } from '../fixtures/app-target';
import { RPC_URLS } from '../lib/rpc-urls';
import { NftsPage } from '../pages/nfts.page';
import { DashboardPage } from '../pages/dashboard.page';

// `count` NFTs named "Goose #0", "Goose #1" and so on.
function geese(count: number) {
  return Array.from({ length: count }, (_, i) => ({ name: `Goose #${i}` }));
}

test.describe('nfts', () => {
  test('lists the NFTs with likely spam hidden, and shows it on Show hidden', async ({
    page,
  }) => {
    const wallet = new DashboardPage(page);
    const nfts = new NftsPage(page);
    await wallet.addFakeWallet();
    await nfts.goto();

    await wallet.connect();

    await expect(nfts.card('Séance Ghost #1').locator('img')).toBeVisible();
    await expect(nfts.card('Candle')).toContainText('No image');
    await expect(nfts.card('Airdrop Pass')).toBeHidden();

    await nfts.showHidden.check();

    await expect(nfts.card('Airdrop Pass')).toContainText('Likely spam');
  });

  test('loads more NFTs below the first 24', async ({ page }) => {
    const wallet = new DashboardPage(page);
    const nfts = new NftsPage(page);
    const { address } = await wallet.addFakeWallet();
    resetNfts({ [address]: geese(25) });
    await nfts.goto();
    await wallet.connect();
    await expect(nfts.card('Goose #0')).toBeVisible();
    await expect(nfts.card('Goose #24')).toBeHidden();

    await nfts.loadMore.click();

    await expect(nfts.card('Goose #24')).toBeVisible();
    await expect(nfts.card('Goose #0')).toBeVisible();
    await expect(nfts.loadMore).toBeHidden();
  });

  test('asks for devnet or mainnet on testnet', async ({ page }) => {
    const wallet = new DashboardPage(page);
    const nfts = new NftsPage(page);
    await wallet.addFakeWallet();
    await nfts.goto();
    await wallet.connect();
    await expect(nfts.card('Séance Ghost #1')).toBeVisible();

    await wallet.pickNetwork('testnet');

    await expect(nfts.nftsPage).toContainText(
      'Switch to devnet or mainnet to see NFTs.',
    );
  });

  // @features: only that build lists mainnet. Testnet has no NFTs, so only a
  // switch between devnet and mainnet keeps the gallery on screen.
  test(
    'drops a load error after a network switch',
    { tag: '@features' },
    async ({ page, network }) => {
      network.use(failRpcMethod(RPC_URLS.devnet, 'getAssetsByOwner'));
      const wallet = new DashboardPage(page);
      const nfts = new NftsPage(page);
      await wallet.addFakeWallet();
      await nfts.goto();
      await wallet.connect();
      await expect(nfts.nftsPage).toContainText('Could not load the NFTs');

      await wallet.pickNetwork('mainnet');

      await expect(nfts.card('Séance Ghost #1')).toBeVisible();
    },
  );

  test(
    'shows only the first 24 after a network switch',
    { tag: '@features' },
    async ({ page }) => {
      const wallet = new DashboardPage(page);
      const nfts = new NftsPage(page);
      const { address } = await wallet.addFakeWallet();
      resetNfts({ [address]: geese(25) });
      await nfts.goto();
      await wallet.connect();
      await nfts.loadMore.click();
      await expect(nfts.card('Goose #24')).toBeVisible();

      await wallet.pickNetwork('mainnet');

      await expect(nfts.card('Goose #0')).toBeVisible();
      await expect(nfts.card('Goose #24')).toBeHidden();
      await expect(nfts.loadMore).toBeVisible();
    },
  );
});
