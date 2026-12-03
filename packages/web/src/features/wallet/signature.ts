/** Shortens a base58 signature to its ends, which tell signatures apart. */
export function shortenSignature(signature: string): string {
  return `${signature.slice(0, 4)}…${signature.slice(-4)}`;
}
