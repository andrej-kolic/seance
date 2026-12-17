/**
 * How the queries treat an RPC that refuses a request for coming too often,
 * as public devnet does after about 10 `getTransaction` requests at once.
 * Without Kit imports, so a client's startup code can import the queries.
 */

const TOO_MANY_REQUESTS = 429;

// Whether `error` is Kit's error for an RPC reply with HTTP status 429 (Too
// Many Requests). It reads the status from the error's context, as Kit's
// `SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR` carries it:
// `{ headers, message, statusCode: 429 }`.
function isRateLimited(error: unknown): boolean {
  return (
    error instanceof Error &&
    'context' in error &&
    typeof error.context === 'object' &&
    error.context !== null &&
    'statusCode' in error.context &&
    error.context.statusCode === TOO_MANY_REQUESTS
  );
}

const RATE_LIMIT_RETRIES = 3;

/**
 * Query options that retry a request the RPC refused with 429, after 1, 2,
 * then 4 seconds, and show any other error at once.
 */
export const retryWhenRateLimited = {
  retry: (failureCount: number, error: Error) =>
    failureCount < RATE_LIMIT_RETRIES && isRateLimited(error),
  retryDelay: (attempt: number) => 1000 * 2 ** attempt,
};
