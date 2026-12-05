import { useEffect, useState } from 'react';

/**
 * Returns `value` once it has stayed the same for `delayMs`. While it keeps
 * changing, returns the last value that stayed the same that long.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}
