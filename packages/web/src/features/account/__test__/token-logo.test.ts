import sol from '../token-logos/sol.svg';
import usdc from '../token-logos/usdc.svg';
import { tokenLogoSrc } from '../token-logo';

describe('tokenLogoSrc', () => {
  it('returnsTheBundledFile_forUsdcAndSol', () => {
    expect(tokenLogoSrc('usdc')).toBe(usdc);
    expect(tokenLogoSrc('sol')).toBe(sol);
  });

  it('returnsUndefined_forANameWithNoFile', () => {
    expect(tokenLogoSrc('usdt')).toBeUndefined();
    expect(tokenLogoSrc('constructor')).toBeUndefined();
  });

  it('returnsUndefined_forNoLogo', () => {
    expect(tokenLogoSrc(undefined)).toBeUndefined();
  });
});
