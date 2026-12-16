import { Button } from '@repo/ui';
import { Moon, Sun } from 'lucide-react';
import { useSettings } from '../../stores/settings';

/** The header button that switches between the dark and the light theme. */
export function ThemeSwitch() {
  const theme = useSettings((state) => state.theme);
  const setTheme = useSettings((state) => state.setTheme);

  const other = theme === 'dark' ? 'light' : 'dark';

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={`Switch to ${other} theme`}
      onClick={() => setTheme(other)}
    >
      {theme === 'dark' ? <Sun /> : <Moon />}
    </Button>
  );
}
