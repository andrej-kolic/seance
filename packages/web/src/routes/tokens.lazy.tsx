/**
 * Tokens page (`/tokens`): its component is in `pages/tokens/`, and importing
 * it only here keeps it in its own file.
 */

import { createLazyFileRoute } from '@tanstack/react-router';
import { TokensPage } from '../pages/tokens';

export const Route = createLazyFileRoute('/tokens')({
  component: TokensPage,
});
