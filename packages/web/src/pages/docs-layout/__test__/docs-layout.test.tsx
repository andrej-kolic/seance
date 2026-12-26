import { screen, within } from '@testing-library/react';
import { renderAt } from '../../../app/__test__/render-at';

function findMenu() {
  return screen.findByRole('navigation', { name: 'Docs pages' });
}

describe('docs layout', () => {
  it('opensFirstPageInMenu_whenDocsOpened', async () => {
    const router = renderAt('/docs');

    const links = within(await findMenu()).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'Architecture',
      'Environments',
      'Template',
      'Storybook',
    ]);
    expect(links[3]).toHaveAttribute(
      'href',
      'https://andrej-kolic.github.io/seance/',
    );
    expect(links[0]).toHaveAttribute('aria-current', 'page');
    expect(
      await screen.findByRole('region', { name: 'Architecture' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/docs/architecture');
  });

  it('showsNoMenu_whenPageOutsideDocsOpened', async () => {
    renderAt('/settings');

    await screen.findByRole('region', { name: 'Settings' });
    expect(
      screen.queryByRole('navigation', { name: 'Docs pages' }),
    ).not.toBeInTheDocument();
  });
});
