import type { ReactNode } from 'react';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@repo/ui/shadcn/card';

interface BalanceCardProps {
  /** The large text, such as `1.5 SOL (devnet)`. */
  balance: ReactNode;
  /** The line below it: the account's address, or `Not connected`. */
  account: ReactNode;
  /** The button on the right, such as "Get devnet SOL" or Connect. */
  action: ReactNode;
}

/** The card at the top of the dashboard, with or without a wallet connected. */
export function BalanceCard({ balance, account, action }: BalanceCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>Balance</CardDescription>
        <CardTitle className="text-3xl font-semibold">{balance}</CardTitle>
        <CardAction>{action}</CardAction>
      </CardHeader>
      <CardContent className="text-muted-foreground">{account}</CardContent>
    </Card>
  );
}
