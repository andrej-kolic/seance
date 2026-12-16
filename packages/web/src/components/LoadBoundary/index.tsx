import React from 'react';
import { QueryErrorResetBoundary } from '@tanstack/react-query';
import { Button } from '@repo/ui';
import {
  ErrorBoundary,
  getErrorMessage,
  useErrorBoundary,
} from 'react-error-boundary';

interface LoadErrorProps {
  message: string;
}

// "Try again" resets the boundary, which also runs its `onReset`.
function LoadError({ message }: LoadErrorProps) {
  const { error, resetBoundary } = useErrorBoundary();
  return (
    <span role="alert">
      {message}: {getErrorMessage(error)}{' '}
      <Button variant="outline" size="sm" onClick={resetBoundary}>
        Try again
      </Button>
    </span>
  );
}

interface LoadBoundaryProps {
  /** What failed, such as `Could not load the balance`. */
  message: string;
  /** Clears the error when any of these changes, such as the address. */
  resetKeys: readonly unknown[];
  children: React.ReactNode;
}

/**
 * Shows a failed load in place of its part of the page, as `message` and the
 * error, with "Try again", so the rest of the page, and the header's network
 * dropdown, stay usable: the user can switch away from a network whose RPC
 * is down. A network switch clears the error: the new wallet client starts as
 * 'pending', so the wallet page's account parts mount afresh. An account
 * switch in the wallet keeps them, so `resetKeys` clears it.
 */
export function LoadBoundary({
  message,
  resetKeys,
  children,
}: LoadBoundaryProps) {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        // Without `reset`, the failed query throws its cached error again
        // instead of refetching.
        <ErrorBoundary
          onReset={reset}
          resetKeys={[...resetKeys]}
          fallback={<LoadError message={message} />}
        >
          {children}
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}
