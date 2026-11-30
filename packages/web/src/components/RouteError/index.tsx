import React, { useEffect } from 'react';
import { useRouter, type ErrorComponentProps } from '@tanstack/react-router';
import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import { ErrorScreen } from '../ErrorScreen';

/**
 * The router's default error screen: shown in place of a page that threw, while
 * the layout around it (header, navigation) stays. "Try again" reloads the
 * route.
 */
export function RouteError({ error }: ErrorComponentProps): React.ReactNode {
  const router = useRouter();
  const queryErrorResetBoundary = useQueryErrorResetBoundary();

  // Without the reset, a query that failed throws its cached error again
  // instead of refetching when the page renders after "Try again".
  useEffect(() => {
    queryErrorResetBoundary.reset();
  }, [queryErrorResetBoundary]);

  return (
    <ErrorScreen
      error={error}
      // invalidate also resets the route's error boundary. It can't go in the
      // effect: it rerenders this screen, which would invalidate again.
      onRetry={() => void router.invalidate()}
      data-testid="route-error"
    />
  );
}
