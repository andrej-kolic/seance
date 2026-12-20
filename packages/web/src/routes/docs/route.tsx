/**
 * Layout route of every page under `/docs`. `route.lazy.tsx` imports its
 * component from `src/pages/`, so it loads in its own file.
 */

import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/docs')();
