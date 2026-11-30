/**
 * Asset imports page (`/showcase/asset-imports`): one card per way the app
 * loads an asset. It sits two levels deep, so opening it directly also checks
 * that asset URLs don't depend on the page's path.
 */

import { createLazyFileRoute } from '@tanstack/react-router';
import { ResourceCards } from '../../features/showcase/ResourceCards';

export const Route = createLazyFileRoute('/showcase/asset-imports')({
  component: ResourceCards,
});
