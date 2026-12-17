import type { Transfer } from '@repo/core';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight } from 'lucide-react';
import { TokenLogo } from '../TokenLogo';

interface TransferIconProps {
  /** Undefined while the transfer loads, null when the RPC doesn't have it. */
  transfer: Transfer | null | undefined;
}

/**
 * The logo of what `transfer` moved, SOL's or the token's, with a ↗ badge
 * when sent and a ↙ badge when received. A token without a logo shows the
 * first letter of its symbol or mint, as in the Tokens card; anything but a
 * plain transfer shows ⇄. It is decoration: the row's text
 * says the same.
 */
export function TransferIcon({ transfer }: TransferIconProps) {
  const kind = transfer?.kind ?? 'other';
  const token = transfer?.token;
  const Badge =
    kind === 'sent' ? ArrowUpRight : kind === 'received' ? ArrowDownLeft : null;

  return (
    <span
      className="relative inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-muted"
      aria-hidden
    >
      {kind === 'other' ? (
        <ArrowLeftRight className="size-4" />
      ) : token ? (
        <TokenLogo
          logo={token.info?.logo}
          name={token.info?.symbol ?? token.mint}
        />
      ) : (
        <TokenLogo logo="sol" name="SOL" />
      )}
      {Badge && (
        <span className="absolute -right-1 -bottom-1 rounded-full border bg-background p-0.5">
          <Badge className="size-3" />
        </span>
      )}
    </span>
  );
}
