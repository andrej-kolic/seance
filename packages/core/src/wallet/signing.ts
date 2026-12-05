import {
  address,
  getPublicKeyFromAddress,
  verifySignature,
  type ReadonlyUint8Array,
  type SignatureBytes,
} from '@solana/kit';

/**
 * Whether `signature` is the signature of `message` by the account at
 * `accountAddress`. A wallet returns the signature it made, so this checks
 * that the wallet signed with that account's key.
 * @throws when `accountAddress` is not a Solana address
 */
export async function isSignedBy(
  accountAddress: string,
  message: ReadonlyUint8Array,
  signature: SignatureBytes,
): Promise<boolean> {
  const publicKey = await getPublicKeyFromAddress(address(accountAddress));
  return verifySignature(publicKey, signature, message);
}
