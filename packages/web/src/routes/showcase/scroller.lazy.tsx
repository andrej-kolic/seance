/**
 * Scroller page (`/showcase/scroller`): a list that loads more items as it
 * scrolls.
 */

import { createLazyFileRoute } from '@tanstack/react-router';
import { Scroller } from '../../features/showcase/Scroller';

export const Route = createLazyFileRoute('/showcase/scroller')({
  component: Scroller,
});
