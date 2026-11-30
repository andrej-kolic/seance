/**
 * Errors page route (`/showcase/errors`). `errors.lazy.tsx` imports its
 * component from `src/features/`, so it loads in its own file.
 */

import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/showcase/errors')();
