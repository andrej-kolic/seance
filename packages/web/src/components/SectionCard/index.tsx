import { useId, type ReactNode } from 'react';
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from '@repo/ui/shadcn/card';

interface SectionCardProps {
  /** The heading, which also names the region, such as `Tokens`. */
  title: string;
  /** Shown at the right of the heading, such as a "View all" link. */
  action?: ReactNode;
  children: ReactNode;
}

/** A titled part of a page on its own card, such as the dashboard's "Send". */
export function SectionCard({ title, action, children }: SectionCardProps) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId}>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2 id={headingId}>{title}</h2>
          </CardTitle>
          {action && <CardAction>{action}</CardAction>}
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </section>
  );
}
