import {
  SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR,
  SolanaError,
} from '@solana/kit';
import { describe, expect, it } from 'vitest';
import { errorForLog, rootErrorMessage } from '../errors';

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
