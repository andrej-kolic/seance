import { describe, expect, it } from 'vitest';
import { rootErrorMessage } from '../errors';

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
