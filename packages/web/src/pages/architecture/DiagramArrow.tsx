interface DiagramArrowProps {
  label: string;
  /**
   * What the arrow says, for screen readers: the label alone doesn't name the
   * two boxes. Example: `@repo/web loads data through @repo/core`.
   */
  sentence: string;
  /** The layout where the arrow points up; it points down in the other. */
  up?: 'phone' | 'desktop';
  /** Places the arrow in the diagram's grid, such as `[grid-area:wraps]`. */
  className: string;
}

/**
 * A vertical arrow between two boxes of a diagram, with its label on the
 * right. It is as tall as its grid area.
 */
export function DiagramArrow({
  label,
  sentence,
  up,
  className,
}: DiagramArrowProps) {
  const rotation = {
    phone: 'max-md:rotate-180',
    desktop: 'md:rotate-180',
    never: '',
  }[up ?? 'never'];

  return (
    <div className={`flex min-h-14 gap-2 py-1.5 ${className}`}>
      {/* The wrapper gets the height: an svg with h-full would ignore it in a
          grid row sized by its content. */}
      <div
        className={`relative ml-4 w-3 shrink-0 md:ml-[calc(50%-0.375rem)] ${rotation}`}
      >
        <svg
          className="absolute inset-0 size-full overflow-visible fill-none stroke-muted-foreground stroke-[1.75]"
          aria-hidden
        >
          <line x1="6" x2="6" y1="0" y2="100%" />
          {/* Drawn from the bottom edge up, so it keeps its shape however tall
              the arrow is. */}
          <svg y="100%" className="overflow-visible">
            <path d="M1 -5.5L6 0L11 -5.5" />
          </svg>
        </svg>
      </div>
      <span
        className="self-center text-[0.8125rem] leading-tight text-foreground/75"
        aria-hidden
      >
        {label}
      </span>
      <p className="sr-only">{sentence}</p>
    </div>
  );
}
