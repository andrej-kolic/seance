import { isSolanaError } from '@solana/kit';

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

/**
 * Describes `error` for a log by its innermost cause, the error that
 * `rootErrorMessage` takes the message of: `SolanaError #8100002` for one of
 * Kit's errors, else the cause's name and message, such as
 * `Error: User rejected the request.`. A Kit error gives
 * only its code: its message and context can carry the RPC server's own
 * message, which may repeat an address, and logs reach Sentry.
 */
export function errorForLog(error: unknown): string {
  let current = error;
  while (current instanceof Error && current.cause instanceof Error) {
    current = current.cause;
  }
  if (isSolanaError(current)) {
    // oxlint-disable-next-line no-underscore-dangle -- Kit's name for the code
    return `SolanaError #${current.context.__code}`;
  }
  if (current instanceof Error) return `${current.name}: ${current.message}`;
  return String(current);
}
