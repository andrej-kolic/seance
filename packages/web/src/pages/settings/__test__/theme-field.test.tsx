import { fireEvent, render, screen } from '@testing-library/react';
import { settingsStore } from '../../../stores/settings';
import { ThemeField } from '../ThemeField';

const option = (name: string) => screen.getByRole('button', { name });

describe('ThemeField', () => {
  beforeEach(() => {
    settingsStore.setState(settingsStore.getInitialState());
  });

  it('savesAndPressesTheTheme_whenPicked', () => {
    render(<ThemeField />);

    fireEvent.click(option('Light'));

    expect(settingsStore.getState().theme).toBe('light');
    expect(option('Light')).toHaveAttribute('aria-pressed', 'true');
    expect(option('Dark')).toHaveAttribute('aria-pressed', 'false');
  });

  it('keepsTheTheme_whenThePressedOneIsClicked', () => {
    render(<ThemeField />);

    fireEvent.click(option('Dark'));

    expect(settingsStore.getState().theme).toBe('dark');
    expect(option('Dark')).toHaveAttribute('aria-pressed', 'true');
  });
});
