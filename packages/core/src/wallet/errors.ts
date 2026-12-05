/**
 * The message of the innermost cause of `error`. Kit wraps a failed send in
 * errors that only say it failed; the innermost cause says why, such as the
 * wallet's own refusal.
 */
export function rootErrorMessage(error: Error): string {
  let current = error;
  while (current.cause instanceof Error) current = current.cause;
  return current.message;
}
