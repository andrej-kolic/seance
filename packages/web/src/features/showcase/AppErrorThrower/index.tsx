import { useEffect, useState } from 'react';
import { onAppErrorTriggered } from './trigger';

/**
 * Demo: renders nothing until `triggerAppError()` is called, then throws.
 * `WebApp` renders it outside the router, so its error skips the router's
 * `RouteError` screen and reaches `AppErrorBoundary`, while the button that
 * triggers it can sit on any page. It throws during render, not in the caller,
 * because error boundaries only catch render errors.
 */
export function AppErrorThrower(): null {
  const [shouldThrow, setShouldThrow] = useState(false);

  useEffect(() => onAppErrorTriggered(() => setShouldThrow(true)), []);

  if (shouldThrow) {
    throw new Error('Demo error from outside the router');
  }

  return null;
}
