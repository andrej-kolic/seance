import type { ReactNode } from 'react';

interface DashboardLayoutProps {
  /** The full-width card on top: the balance. */
  summary: ReactNode;
  /** The first row of cards: what the user can do, such as Send. */
  actions: ReactNode;
  /** The row below: what the account holds and did, such as Tokens. */
  activity: ReactNode;
}

/**
 * The dashboard's grid, with or without a wallet connected: `summary` on top,
 * then a row of two `actions` cards, stretched to the same height, then the
 * `activity` cards in two columns. On a narrow screen it is one column.
 */
export function DashboardLayout({
  summary,
  actions,
  activity,
}: DashboardLayoutProps) {
  return (
    <div className="space-y-6">
      <div className="min-w-0">{summary}</div>
      <div className="grid gap-6 *:min-w-0 md:grid-cols-2">{actions}</div>
      <div className="grid items-start gap-6 *:min-w-0 md:grid-cols-2">
        {activity}
      </div>
    </div>
  );
}
