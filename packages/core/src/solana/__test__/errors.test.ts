import {
  address,
  createFailedToSendTransactionError,
  createTransactionMessage,
  failedSingleTransactionPlanResult,
  pipe,
  setTransactionMessageFeePayer,
  signature,
  SOLANA_ERROR__BLOCK_HEIGHT_EXCEEDED,
  SOLANA_ERROR__INSTRUCTION_ERROR__CUSTOM,
  SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR,
  SOLANA_ERROR__RPC_SUBSCRIPTIONS__CHANNEL_CONNECTION_CLOSED,
  SolanaError,
  type Signature,
} from '@solana/kit';
import { describe, expect, it } from 'vitest';
import { errorForLog, rootErrorMessage, unconfirmedSignature } from '../errors';

describe('rootErrorMessage', () => {
  it('returnsTheInnermostCausesMessage_whenErrorsAreWrapped', () => {
    const refusal = new Error('User rejected the request.');
    const error = new Error('Send failed', {
      cause: new Error('Signing failed', { cause: refusal }),
    });

    expect(rootErrorMessage(error)).toBe('User rejected the request.');
  });

  it('returnsTheErrorsOwnMessage_whenItHasNoCause', () => {
    expect(rootErrorMessage(new Error('Network down'))).toBe('Network down');
  });
});

describe('errorForLog', () => {
  it('returnsOnlyTheCode_whenTheInnermostCauseIsAKitError', () => {
    const kitError = new SolanaError(SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR, {
      headers: new Headers(),
      message: 'Internal Server Error',
      statusCode: 500,
    });
    const error = new Error('Send failed', { cause: kitError });

    expect(errorForLog(error)).toBe(
      `SolanaError #${SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR}`,
    );
  });

  it('returnsTheInnermostCausesNameAndMessage_whenItIsAPlainError', () => {
    const error = new Error('Send failed', {
      cause: new TypeError('Failed to fetch'),
    });

    expect(errorForLog(error)).toBe('TypeError: Failed to fetch');
  });
});

describe('unconfirmedSignature', () => {
  const SIGNATURE = signature(
    '5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW',
  );
  const message = pipe(createTransactionMessage({ version: 0 }), (m) =>
    setTransactionMessageFeePayer(
      address('11111111111111111111111111111111'),
      m,
    ),
  );

  // The error Kit's sendTransaction throws when the send of one transaction
  // fails with `cause`, after the wallet signed it when `signed` is given.
  function failedSend(cause: Error, signed?: Signature) {
    return createFailedToSendTransactionError(
      failedSingleTransactionPlanResult(
        message,
        cause,
        signed && { signature: signed },
      ),
    );
  }

  const webSocketClosed = () =>
    new SolanaError(SOLANA_ERROR__RPC_SUBSCRIPTIONS__CHANNEL_CONNECTION_CLOSED);

  it('returnsTheSignature_whenTheConfirmationWebSocketClosed', () => {
    const error = failedSend(webSocketClosed(), SIGNATURE);

    expect(unconfirmedSignature(error)).toBe(SIGNATURE);
  });

  it('returnsUndefined_whenTheSendWasNeverSigned', () => {
    expect(unconfirmedSignature(failedSend(webSocketClosed()))).toBeUndefined();
  });

  it('returnsUndefined_whenTheSendRequestGotAnHttpError', () => {
    const httpError = new SolanaError(SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR, {
      headers: new Headers(),
      message: 'Too Many Requests',
      statusCode: 429,
    });

    expect(
      unconfirmedSignature(failedSend(httpError, SIGNATURE)),
    ).toBeUndefined();
  });

  it('returnsUndefined_whenTheBlockhashExpiredBeforeItLanded', () => {
    const expired = new SolanaError(SOLANA_ERROR__BLOCK_HEIGHT_EXCEEDED, {
      currentBlockHeight: 101n,
      lastValidBlockHeight: 100n,
    });

    expect(
      unconfirmedSignature(failedSend(expired, SIGNATURE)),
    ).toBeUndefined();
  });

  it('returnsUndefined_whenTheTransactionFailedOnChain', () => {
    const failure = new SolanaError(SOLANA_ERROR__INSTRUCTION_ERROR__CUSTOM, {
      code: 1,
      index: 0,
    });

    expect(
      unconfirmedSignature(failedSend(failure, SIGNATURE)),
    ).toBeUndefined();
  });

  it('returnsUndefined_whenTheErrorIsNotAFailedSend', () => {
    expect(unconfirmedSignature(new Error('Network down'))).toBeUndefined();
  });
});
