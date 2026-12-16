/**
 * Settings page (`/settings`): edits the settings, which are saved in the
 * browser as they change.
 */

import { Input } from '@repo/ui';
import { useSettings } from '../../stores/settings';
import { ThemeField } from './ThemeField';

export function SettingsPage() {
  const username = useSettings((state) => state.username);
  const setUsername = useSettings((state) => state.setUsername);

  return (
    <section
      className="mx-auto max-w-2xl space-y-4"
      aria-label="Settings"
      data-testid="settings-page"
    >
      <h1>Settings</h1>
      {/* Each child is one row: the setting's name, then its control. */}
      <div className="divide-y rounded-2xl bg-card ring-1 ring-foreground/10 *:flex *:min-h-14 *:items-center *:justify-between *:gap-4 *:px-4 *:py-2">
        <label htmlFor="username">
          Username
          <Input
            id="username"
            className="max-w-60"
            placeholder="Your name"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
        </label>
        <ThemeField />
      </div>
    </section>
  );
}
