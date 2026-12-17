import { tokenLogoSrc } from '../../token-logo';

interface TokenLogoProps {
  /** The logo name from `TokenInfo`, such as `usdc`, or `sol`. */
  logo: string | undefined;
  /**
   * What the circle shows the first letter of when the app has no image for
   * `logo`: the token's symbol, or its mint address when the app doesn't know
   * the token.
   */
  name: string;
}

/**
 * A token's logo in a 32-pixel circle: the image this app ships for `logo`,
 * or, for any other token, the first letter of `name` on a grey circle, such
 * as `U` for the mint `US51…ELFx`. It is decoration: the row's text names the
 * token.
 */
export function TokenLogo({ logo, name }: TokenLogoProps) {
  const src = tokenLogoSrc(logo);

  if (src) {
    return (
      <img
        className="size-8 shrink-0 rounded-full"
        src={src}
        alt=""
        width={32}
        height={32}
      />
    );
  }
  return (
    <span
      className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium text-muted-foreground"
      aria-hidden
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}
