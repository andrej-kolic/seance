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
    // Full height, so cards side by side in a grid row are as tall as the
    // tallest; a card in a column of its own keeps its content's height. The
    // content fills the card, so a form can push its button to the bottom.
    <section aria-labelledby={headingId} className="h-full">
      <Card className="h-full">
        <CardHeader>
          <CardTitle>
            <h2 id={headingId}>{title}</h2>
          </CardTitle>
          {action && <CardAction>{action}</CardAction>}
        </CardHeader>
        <CardContent className="flex-1">{children}</CardContent>
      </Card>
    </section>
  );
}
