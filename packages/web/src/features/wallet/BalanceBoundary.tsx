import React from 'react';
import { QueryErrorResetBoundary } from '@tanstack/react-query';
import {
  ErrorBoundary,
  getErrorMessage,
  type FallbackProps,
} from 'react-error-boundary';

function BalanceError({
  error,
  resetErrorBoundary,
}: FallbackProps): React.JSX.Element {
  return (
    <span role="alert">
      Could not load the balance: {getErrorMessage(error)}{' '}
      <button type="button" onClick={resetErrorBoundary}>
        Try again
      </button>
    </span>
  );
}

/**
 * Shows a failed balance load in place of the balance, with "Try again", so
 * the rest of the page, the network dropdown included, stays usable: the user
 * can switch away from a network whose RPC is down. A switch clears the error:
 * the new wallet client starts as 'pending', so the panel mounts afresh.
 */
export function BalanceBoundary({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        // Without `reset`, the failed query throws its cached error again
        // instead of refetching.
        <ErrorBoundary onReset={reset} FallbackComponent={BalanceError}>
          {children}
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}
