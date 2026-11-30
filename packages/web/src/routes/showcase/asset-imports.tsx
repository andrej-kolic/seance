/**
 * Asset imports page route (`/showcase/asset-imports`).
 * `asset-imports.lazy.tsx` imports its component from `src/features/`, so it
 * loads in its own file.
 */

import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/showcase/asset-imports')();
