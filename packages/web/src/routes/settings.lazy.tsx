/**
 * Settings page (`/settings`): its component is in `pages/settings/`, and
 * importing it only here keeps it in its own file.
 */

import { createLazyFileRoute } from '@tanstack/react-router';
import { SettingsPage } from '../pages/settings';

export const Route = createLazyFileRoute('/settings')({
  component: SettingsPage,
});
