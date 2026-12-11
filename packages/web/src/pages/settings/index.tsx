/**
 * Settings page (`/settings`): edits the settings, which are saved in the
 * browser as they change.
 */

import { useSettings } from '../../stores/settings';

export function SettingsPage() {
  const username = useSettings((state) => state.username);
  const setUsername = useSettings((state) => state.setUsername);

  return (
    <section
      className="SettingsPage"
      aria-label="Settings"
      data-testid="settings-page"
    >
      <h1>Settings</h1>
      <label>
        Username{' '}
        <input
          value={username}
          onChange={(event) => setUsername(event.target.value)}
        />
      </label>
    </section>
  );
}
