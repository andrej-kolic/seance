import type { ReactNode } from 'react';
import { Card, CardDescription, CardTitle } from '@repo/ui/shadcn/card';

const LOOKS = {
  plain: { box: '', text: '' },
  filled: {
    box: 'bg-primary text-primary-foreground',
    text: 'text-primary-foreground',
  },
  dashed: {
    box: 'border-[1.5px] border-dashed border-ring bg-background shadow-none ring-0 dark:ring-0',
    text: '',
  },
} as const;

interface DiagramBoxProps {
  name: string;
  /** One sentence on what this part does. */
  description: string;
  /** Main technologies, such as `React 19, TanStack Router`. */
  technologies?: string;
  /** The part's code; makes the name a link. */
  href?: string;
  look?: keyof typeof LOOKS;
  /** Places the box in the diagram's grid, such as `[grid-area:core]`. */
  className: string;
  /** Shown below the text. */
  children?: ReactNode;
}

/** One part of the project in a diagram. */
export function DiagramBox({
  name,
  description,
  technologies,
  href,
  look = 'plain',
  className,
  children,
}: DiagramBoxProps) {
  const { box, text } = LOOKS[look];

  return (
    <Card
      className={`justify-center gap-1 rounded-3xl px-4 py-4 md:px-5 ${box} ${className}`}
    >
      <CardTitle>
        <h2 className="wrap-anywhere">
          {href === undefined ? (
            name
          ) : (
            <a href={href} className="no-underline hover:underline">
              {name}
            </a>
          )}
        </h2>
      </CardTitle>
      <CardDescription className={text}>{description}</CardDescription>
      {technologies !== undefined && (
        <p className="mt-1 font-medium">{technologies}</p>
      )}
      {children}
    </Card>
  );
}
