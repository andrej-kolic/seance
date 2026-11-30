const listeners = new Set<() => void>();

/**
 * Makes `AppErrorThrower` throw on its next render. Does nothing when it isn't
 * mounted.
 */
export function triggerAppError(): void {
  for (const listener of listeners) {
    listener();
  }
}

/**
 * Calls `listener` on each `triggerAppError()`; returns a function that stops
 * it.
 */
export function onAppErrorTriggered(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
