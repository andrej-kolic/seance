import { getAddressDecoder } from '@solana/kit';
import { describe, expect, it } from 'vitest';
import { DEMO_WALLET_KEY } from '../fake-wallet';

describe('DEMO_WALLET_KEY', () => {
  it('has the address of its public key', () => {
    expect(
      getAddressDecoder().decode(new Uint8Array(DEMO_WALLET_KEY.publicKey)),
    ).toBe(DEMO_WALLET_KEY.address);
  });

  it('signs with the secret key of its public key', async () => {
    const message = new TextEncoder().encode('demo');
    const privateKey = await crypto.subtle.importKey(
      'pkcs8',
      new Uint8Array(DEMO_WALLET_KEY.secretKey),
      'Ed25519',
      false,
      ['sign'],
    );
    const publicKey = await crypto.subtle.importKey(
      'raw',
      new Uint8Array(DEMO_WALLET_KEY.publicKey),
      'Ed25519',
      false,
      ['verify'],
    );
    const signature = await crypto.subtle.sign('Ed25519', privateKey, message);
    await expect(
      crypto.subtle.verify('Ed25519', publicKey, signature, message),
    ).resolves.toBe(true);
  });
});
