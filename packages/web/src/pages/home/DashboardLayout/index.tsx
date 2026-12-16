import type { ReactNode } from 'react';

interface DashboardLayoutProps {
  /** The full-width card on top: the balance. */
  summary: ReactNode;
  /** The left column: what the user can do, such as Send. */
  actions: ReactNode;
  /** The right column: what the account holds and did, such as Tokens. */
  activity: ReactNode;
}

/**
 * The dashboard's grid, with or without a wallet connected. On a narrow screen
 * it is one column: `summary`, `actions`, `activity`.
 */
export function DashboardLayout({
  summary,
  actions,
  activity,
}: DashboardLayoutProps) {
  return (
    <div className="grid items-start gap-6 md:grid-cols-2">
      <div className="min-w-0 md:col-span-2">{summary}</div>
      <div className="min-w-0 space-y-6">{actions}</div>
      <div className="min-w-0 space-y-6">{activity}</div>
    </div>
  );
}
