import { fireEvent, render, screen } from '@testing-library/react';
import '../../../app/theme';
import { settingsStore } from '../../../stores/settings';
import { ThemeSwitch } from '..';

describe('ThemeSwitch', () => {
  beforeEach(() => {
    settingsStore.setState(settingsStore.getInitialState());
  });

  it('startsDark_whenNothingIsSaved', () => {
    render(<ThemeSwitch />);

    expect(document.documentElement).toHaveClass('dark');
    expect(
      screen.getByRole('button', { name: 'Switch to light theme' }),
    ).toBeInTheDocument();
  });

  it('switchesThePageToLightAndBack_whenClicked', () => {
    render(<ThemeSwitch />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Switch to light theme' }),
    );
    expect(document.documentElement).not.toHaveClass('dark');

    fireEvent.click(
      screen.getByRole('button', { name: 'Switch to dark theme' }),
    );
    expect(document.documentElement).toHaveClass('dark');
  });
});
