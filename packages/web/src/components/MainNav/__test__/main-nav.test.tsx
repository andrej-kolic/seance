import { fireEvent, screen, within } from '@testing-library/react';
import { renderAt } from '../../../app/__test__/render-at';

async function openMenu() {
  const router = renderAt('/settings');
  const menu = within(await screen.findByRole('navigation', { name: 'Main' }));
  return { menu, router };
}

describe('MainNav', () => {
  it('listsThePagesInOrder', async () => {
    const { menu } = await openMenu();

    expect(menu.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Dashboard',
      'Tokens',
      'Transactions',
      'NFTs',
      'Architecture',
      'Settings',
      'About',
    ]);
  });

  it('opensArchitecturePage_whenItsLinkClicked', async () => {
    const { menu, router } = await openMenu();

    fireEvent.click(menu.getByRole('link', { name: 'Architecture' }));

    expect(
      await screen.findByRole('region', { name: 'Architecture' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/architecture');
  });
});
