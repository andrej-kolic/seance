/**
 * Shortens a base58 signature or address to its first and last 4 characters,
 * which are enough to tell two apart on one page.
 * @example
 * shortenBase58('4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU'); // '4zMM…ncDU'
 */
export function shortenBase58(text: string): string {
  return `${text.slice(0, 4)}…${text.slice(-4)}`;
}
