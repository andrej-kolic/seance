import { ToggleGroup, ToggleGroupItem } from '@repo/ui';
import { Moon, Sun } from 'lucide-react';
import { useSettings } from '../../stores/settings';

const THEMES = [
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'light', label: 'Light', Icon: Sun },
] as const;

/** The "Theme" setting: shows every theme, with the current one pressed. */
export function ThemeField() {
  const theme = useSettings((state) => state.theme);
  const setTheme = useSettings((state) => state.setTheme);

  return (
    <div>
      <div id="theme-label">Theme</div>
      <ToggleGroup
        aria-labelledby="theme-label"
        variant="outline"
        spacing={0}
        value={[theme]}
        onValueChange={([value]) => {
          // Clicking the pressed theme unpresses it and gives an empty list;
          // the theme then stays as it is.
          const picked = THEMES.find((option) => option.value === value);
          if (picked) setTheme(picked.value);
        }}
      >
        {THEMES.map(({ value, label, Icon }) => (
          <ToggleGroupItem key={value} value={value}>
            <Icon data-icon="inline-start" />
            {label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
