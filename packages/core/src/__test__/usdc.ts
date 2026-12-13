import { address } from '@solana/kit';
import type { TokenHolding } from '../account/token-holding';
import { tokenAccountAddress } from '../mocks/handlers';

/** Devnet USDC, one of the two tokens the mocked RPC gives every account. */
export const USDC_MINT = address(
  '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU',
);

/** The sample 12.5 USDC that `owner` holds, as the page passes it on. */
export async function usdcHolding(owner: string): Promise<TokenHolding> {
  return {
    source: address(await tokenAccountAddress(owner, USDC_MINT)),
    mint: USDC_MINT,
    decimals: 6,
    amount: 12_500_000n,
  };
}
