/**
 * Shared helper for the E2E tests of the NFT page: finds its parts.
 * Connecting and picking a network go through `DashboardPage`, whose header
 * parts every page shares.
 */

import type { Locator, Page } from '@playwright/test';

export class NftsPage {
  readonly page: Page;
  readonly nftsPage: Locator;
  /** The grid of NFT cards. */
  readonly grid: Locator;
  readonly showHidden: Locator;
  readonly loadMore: Locator;

  constructor(page: Page) {
    this.page = page;
    this.nftsPage = page.getByTestId('nfts-page');
    this.grid = this.nftsPage.getByRole('list', { name: 'NFTs' });
    this.showHidden = this.nftsPage.getByRole('checkbox', {
      name: /Show hidden/,
    });
    this.loadMore = this.nftsPage.getByRole('button', { name: 'Load more' });
  }

  async goto(): Promise<void> {
    await this.page.goto('/nfts');
  }

  /**
   * The card of the NFT named exactly `name`: `Séance Ghost #1` finds that
   * card, not `Séance Ghost #10`.
   */
  card(name: string): Locator {
    return this.grid.getByRole('listitem').filter({
      has: this.page.getByRole('link', { name, exact: true }),
    });
  }
}
