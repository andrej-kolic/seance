import { useId, type ReactNode } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@repo/ui/shadcn/card';

interface SectionCardProps {
  /** The heading, which also names the region, such as `Tokens`. */
  title: string;
  children: ReactNode;
}

/** A titled part of a page on its own card, such as the dashboard's "Send". */
export function SectionCard({ title, children }: SectionCardProps) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId}>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2 id={headingId}>{title}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </section>
  );
}
