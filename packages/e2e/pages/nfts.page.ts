/**
 * Shared helper for the E2E tests of the NFT page: finds its parts and turns
 * its pages. Connecting and picking a network go through `DashboardPage`, whose
 * header parts every page shares.
 */

import type { Locator, Page } from '@playwright/test';

export class NftsPage {
  readonly page: Page;
  readonly nftsPage: Locator;
  /** The grid of NFT cards. */
  readonly grid: Locator;
  readonly showHidden: Locator;
  readonly next: Locator;
  readonly previous: Locator;

  constructor(page: Page) {
    this.page = page;
    this.nftsPage = page.getByTestId('nfts-page');
    this.grid = this.nftsPage.getByRole('list', { name: 'NFTs' });
    this.showHidden = this.nftsPage.getByRole('checkbox', {
      name: /Show hidden/,
    });
    this.next = this.nftsPage.getByRole('button', { name: 'Next' });
    this.previous = this.nftsPage.getByRole('button', { name: 'Previous' });
  }

  async goto(): Promise<void> {
    await this.page.goto('/nfts');
  }

  /** The card of the NFT named `name`, such as `Séance Ghost #1`. */
  card(name: string): Locator {
    return this.grid.getByRole('listitem').filter({ hasText: name });
  }
}
