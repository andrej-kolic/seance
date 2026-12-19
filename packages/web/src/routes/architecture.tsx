/**
 * Architecture page route (`/architecture`). `architecture.lazy.tsx` imports
 * its component from `src/pages/`, so it loads in its own file.
 */

import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/architecture')();
