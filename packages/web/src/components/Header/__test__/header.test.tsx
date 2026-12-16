import { fireEvent, screen, within } from '@testing-library/react';
import { renderAt } from '../../../app/__test__/render-at';

describe('Header', () => {
  it('showsTitlePageLinksAndThemeButton_whenPageOpened', async () => {
    renderAt('/settings');

    const header = within(await screen.findByRole('banner'));
    expect(header.getByText('Test app')).toBeInTheDocument();
    expect(header.getByRole('link', { name: 'Settings' })).toBeInTheDocument();
    expect(header.getByRole('button', { name: /theme/ })).toBeInTheDocument();
  });

  it('opensHomePage_whenLogoAndTitleClicked', async () => {
    const router = renderAt('/settings');
    const header = within(await screen.findByRole('banner'));

    fireEvent.click(header.getByRole('link', { name: 'Test app' }));

    expect(
      await screen.findByRole('region', { name: 'Dashboard' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });
});
