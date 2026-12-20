import { fireEvent, screen, within } from '@testing-library/react';
import { renderAt } from '../../../app/__test__/render-at';

describe('Header', () => {
  it('showsTitleNavThemeButtonAndSettingsLink_whenPageOpened', async () => {
    renderAt('/settings');

    const header = within(await screen.findByRole('banner'));
    expect(header.getByText('Test app')).toBeInTheDocument();
    expect(
      header.getByRole('navigation', { name: 'Main' }),
    ).toBeInTheDocument();
    expect(header.getByRole('button', { name: /theme/ })).toBeInTheDocument();
    expect(header.getByRole('link', { name: 'Settings' })).toBeInTheDocument();
  });

  it('opensSettingsPage_whenGearButtonClicked', async () => {
    const router = renderAt('/tokens');
    const header = within(await screen.findByRole('banner'));

    fireEvent.click(header.getByRole('link', { name: 'Settings' }));

    expect(
      await screen.findByRole('region', { name: 'Settings' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/settings');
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
