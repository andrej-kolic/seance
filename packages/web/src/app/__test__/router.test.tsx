import { fireEvent, screen } from '@testing-library/react';
import { renderAt } from './render-at';

describe('router', () => {
  it('rendersPageInLayoutWithContextTitle_whenOpenedAtItsPath', async () => {
    renderAt('/about');

    expect(
      await screen.findByRole('heading', { name: 'About' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('banner')).toHaveTextContent('Test app');
    expect(
      screen.getByRole('navigation', { name: 'Main' }),
    ).toBeInTheDocument();
  });

  it('showsLinkedPage_whenNavLinkClicked', async () => {
    const router = renderAt('/about');
    await screen.findByRole('heading', { name: 'About' });

    fireEvent.click(screen.getByRole('link', { name: 'Settings' }));

    expect(
      await screen.findByRole('heading', { name: 'Settings' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/settings');
    expect(
      screen.queryByRole('heading', { name: 'About' }),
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
