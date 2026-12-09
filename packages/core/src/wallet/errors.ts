import {
  isFailedSingleTransactionPlanResult,
  isSolanaError,
  isTransactionPlanResult,
  SOLANA_ERROR__FAILED_TO_SEND_TRANSACTION,
  type Signature,
} from '@solana/kit';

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

// Kit's codes for a failure of the WebSocket that confirms a send, such as
// `SOLANA_ERROR__RPC_SUBSCRIPTIONS__CHANNEL_FAILED_TO_CONNECT`. Only these
// come after the network took the transaction: an HTTP error on the send
// itself, a refusal or an expired blockhash means it can't land.
const SUBSCRIPTION_ERROR_CODES = { first: 8_190_000, last: 8_190_999 };

function isSubscriptionError(error: unknown): boolean {
  if (!isSolanaError(error)) return false;
  // oxlint-disable-next-line no-underscore-dangle -- Kit's name for the code
  const code = error.context.__code;
  return (
    code >= SUBSCRIPTION_ERROR_CODES.first &&
    code <= SUBSCRIPTION_ERROR_CODES.last
  );
}

/**
 * The signature of a send that may have landed although `error` reports it
 * failed, or undefined when it can't have. Kit sends a signed transaction and
 * then waits on a WebSocket for the network to confirm it; when that
 * WebSocket fails, the transfer can still land. Any other failure, such as the
 * wallet's refusal, an HTTP error on the send or a failed transaction, gives
 * undefined.
 *
 * @example
 * // A send whose confirmation WebSocket closed:
 * unconfirmedSignature(error); // '5VERv8NMvzbJMEkV8xnrLkEaWR...'
 * // The send request got HTTP 500:
 * unconfirmedSignature(error); // undefined
 */
export function unconfirmedSignature(error: Error): Signature | undefined {
  if (
    !isSolanaError(error, SOLANA_ERROR__FAILED_TO_SEND_TRANSACTION) ||
    !isSubscriptionError(error.cause)
  ) {
    return undefined;
  }
  const { transactionPlanResult } = error.context;
  if (
    !isTransactionPlanResult(transactionPlanResult) ||
    !isFailedSingleTransactionPlanResult(transactionPlanResult)
  ) {
    return undefined;
  }
  return transactionPlanResult.context.signature;
}
