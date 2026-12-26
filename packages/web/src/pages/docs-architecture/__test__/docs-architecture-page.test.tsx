import { screen, within } from '@testing-library/react';
import { renderAt } from '../../../app/__test__/render-at';

async function openPage() {
  renderAt('/docs/architecture');
  return within(await screen.findByRole('region', { name: 'Architecture' }));
}

describe('/docs/architecture', () => {
  it('saysWhatEachArrowConnects_forScreenReaders', async () => {
    const page = await openPage();

    for (const sentence of [
      'Each app in apps/ wraps @repo/web',
      '@repo/web signs with the wallet',
      '@repo/web loads data through @repo/core',
      '@repo/web builds screens from @repo/ui',
      'Your next client would reuse @repo/core',
      '@repo/core calls the Solana RPC over HTTP',
      '@repo/core calls the mocked RPC in development',
      'Storybook displays @repo/ui',
    ]) {
      expect(page.getByText(sentence)).toBeInTheDocument();
    }
  });

  it('linksOnlyBoxesWithCodeInTheRepo_toTheirFolders', async () => {
    const page = await openPage();
    const links = page
      .getAllByRole('link')
      .filter((link) => link.closest('h2'))
      .map((link) => [link.textContent, link.getAttribute('href')]);

    const main = 'https://github.com/andrej-kolic/seance/tree/main';
    expect(links).toEqual([
      ['apps/', `${main}/apps`],
      ['@repo/web', `${main}/packages/web`],
      ['@repo/core', `${main}/packages/core`],
      ['@repo/ui', `${main}/packages/ui`],
      ['Mocked RPC', `${main}/packages/core/src/solana/mocks`],
      ['Storybook', `${main}/apps/ui-storybook`],
    ]);
    for (const name of ['Wallet', 'Your next client', 'Solana RPC']) {
      expect(page.getByRole('heading', { name })).toBeInTheDocument();
    }
  });

  it('linksToThePublishedStorybook', async () => {
    const page = await openPage();

    expect(page.getByRole('link', { name: 'open Storybook' })).toHaveAttribute(
      'href',
      'https://andrej-kolic.github.io/seance/',
    );
  });
});
