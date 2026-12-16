import { fireEvent, screen } from '@testing-library/react';
import { renderAt } from './render-at';

describe('router', () => {
  it('rendersPageInLayoutWithContextTitle_whenOpenedAtItsPath', async () => {
    renderAt('/settings');

    expect(
      await screen.findByRole('heading', { name: 'Settings' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('banner')).toHaveTextContent('Test app');
    expect(
      screen.getByRole('navigation', { name: 'Main' }),
    ).toBeInTheDocument();
  });

  it('showsLinkedPage_whenNavLinkClicked', async () => {
    const router = renderAt('/settings');
    await screen.findByRole('heading', { name: 'Settings' });

    fireEvent.click(screen.getByRole('link', { name: 'Dashboard' }));

    expect(
      await screen.findByRole('region', { name: 'Dashboard' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(
      screen.queryByRole('heading', { name: 'Settings' }),
    ).not.toBeInTheDocument();
  });

  it('showsNotFoundInLayout_whenNoRouteMatches', async () => {
    renderAt('/no-such-page');

    expect(
      await screen.findByRole('region', { name: 'Page not found' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('banner')).toBeInTheDocument();
  });
});
