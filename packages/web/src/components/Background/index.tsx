import { useId } from 'react';

/**
 * The faint hexagon grid and slowly drifting glow behind every page. It fills
 * its nearest positioned parent and fades out just before the edges, so it
 * never touches the header, the footer or the sides of the window.
 */
export function Background() {
  const patternId = useId();

  return (
    <div
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden mask-[radial-gradient(ellipse_50%_50%,black_75%,transparent_99%)]"
      aria-hidden
    >
      <svg className="absolute inset-0 size-full opacity-80 dark:opacity-50">
        {/* One repeat: a hexagon, and the line down to the next row. */}
        <pattern
          id={patternId}
          x="50%"
          width="56"
          height="96"
          patternUnits="userSpaceOnUse"
        >
          <path
            className="fill-none stroke-violet/25"
            d="M28 0L56 16V48L28 64L0 48V16ZM28 64V96"
          />
        </pattern>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>
      {/* Wider than the window, so its edges stay out of view as it drifts. */}
      <div className="absolute inset-y-0 -inset-x-96 bg-[radial-gradient(ellipse_48rem_60%_at_50%_40%,var(--primary),color-mix(in_oklab,var(--primary)_40%,transparent)_45%,transparent)] opacity-20 motion-safe:animate-glow-drift dark:opacity-28" />
    </div>
  );
}
