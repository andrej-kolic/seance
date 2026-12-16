import { settingsStore } from '../stores/settings';

// Tailwind's `dark:` classes and the dark colors in @repo/ui/theme.css apply
// while <html> has the `dark` class. On load, public/theme.js has already set
// it; this keeps it equal to the setting from then on.
function applyTheme() {
  const { theme } = settingsStore.getState();
  document.documentElement.classList.toggle('dark', theme === 'dark');
}

applyTheme();
settingsStore.subscribe(applyTheme);
