import usdc from '../token-logos/usdc.svg';
import { tokenLogoSrc } from '../token-logo';

describe('tokenLogoSrc', () => {
  it('returnsTheBundledFile_forUsdc', () => {
    expect(tokenLogoSrc('usdc')).toBe(usdc);
  });

  it('returnsUndefined_forANameWithNoFile', () => {
    expect(tokenLogoSrc('usdt')).toBeUndefined();
    expect(tokenLogoSrc('constructor')).toBeUndefined();
  });

  it('returnsUndefined_forNoLogo', () => {
    expect(tokenLogoSrc(undefined)).toBeUndefined();
  });
});
