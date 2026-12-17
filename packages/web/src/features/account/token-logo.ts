import sol from './token-logos/sol.svg';
import usdc from './token-logos/usdc.svg';

// A Map, not an object, so a name such as `constructor` finds nothing
// instead of a property every object inherits.
const LOGO_FILES: ReadonlyMap<string, string> = new Map([
  ['sol', sol],
  ['usdc', usdc],
]);

/**
 * Returns the address of the image this app ships for a `TokenInfo` logo
 * name from `@repo/core`, as the bundler gives it for the imported file, or
 * `undefined` when the app has no image for the name; the row then shows no
 * logo.
 * @example
 * tokenLogoSrc('usdc'); // the bundled usdc.svg: a file address or a data: URL
 * tokenLogoSrc('usdt'); // undefined
 */
export function tokenLogoSrc(logo: string | undefined): string | undefined {
  return logo === undefined ? undefined : LOGO_FILES.get(logo);
}
