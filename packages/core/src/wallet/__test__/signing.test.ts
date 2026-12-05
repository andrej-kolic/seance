import { describe, expect, it } from 'vitest';
import { generateKeyPairSigner, getUtf8Encoder, signBytes } from '@solana/kit';
import { isSignedBy } from '../signing';

const MESSAGE = getUtf8Encoder().encode('Sign this, please');

describe('isSignedBy', () => {
  it('returnsTrue_whenTheAccountsKeySignedTheMessage', async () => {
    const signer = await generateKeyPairSigner();
    const signature = await signBytes(signer.keyPair.privateKey, MESSAGE);

    expect(await isSignedBy(signer.address, MESSAGE, signature)).toBe(true);
  });

  it('returnsFalse_whenAnotherKeySignedTheMessage', async () => {
    const signer = await generateKeyPairSigner();
    const other = await generateKeyPairSigner();
    const signature = await signBytes(other.keyPair.privateKey, MESSAGE);

    expect(await isSignedBy(signer.address, MESSAGE, signature)).toBe(false);
  });
});
