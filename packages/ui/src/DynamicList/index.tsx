import type { ComponentProps, ReactNode } from 'react';
import { Button } from '../shadcn/button';
import { useListObserver, type ListStatus } from './hooks';

export interface ListItem {
  id: string;
  content: ReactNode;
}

export type { ListStatus };

interface DynamicListProps {
  items: ListItem[];
  listStatus: ListStatus;
  fetchNext: () => Promise<void>;
  abortFetch: () => void;
  'data-testid'?: string;
}

interface TriggerLook {
  readonly label: string;
  readonly variant: ComponentProps<typeof Button>['variant'];
}

const TRIGGER_LOOKS: Record<ListStatus, TriggerLook> = {
  idle: { label: 'Load more', variant: 'default' },
  loading: { label: 'Abort load...', variant: 'secondary' },
  aborted: { label: 'Retry', variant: 'outline' },
  error: { label: 'Retry', variant: 'destructive' },
  done: { label: 'No more items', variant: 'secondary' },
};

/**
 * Infinite-scroll list driven by IntersectionObserver: auto-calls fetchNext
 * when the trigger enters view.
 * Calls abortFetch, which cancels an in-flight load, whenever listStatus or
 * abortFetch changes, and on unmount.
 */
export function DynamicList(props: DynamicListProps) {
  const {
    items,
    listStatus,
    fetchNext,
    abortFetch,
    'data-testid': dataTestId,
  } = props;

  const { label, variant } = TRIGGER_LOOKS[listStatus];

  const containerRef = useListObserver({ listStatus, fetchNext, abortFetch });

  return (
    <>
      {/* <div>status: {listStatus}</div> */}

      <div
        className="h-75 overflow-y-auto rounded-2xl p-3 ring-1 ring-foreground/10"
        ref={containerRef}
        data-testid={dataTestId}
      >
        <ol className="flex flex-col gap-2.5">
          {items.map((item: ListItem) => (
            <li
              key={item.id}
              data-list-item
              className="rounded-xl bg-muted/40 p-5 data-visible:bg-muted"
            >
              {item.content}
            </li>
          ))}
        </ol>

        <Button
          data-list-trigger
          className="mt-5"
          size="lg"
          variant={variant}
          disabled={listStatus === 'done'}
          onClick={() => {
            if (
              listStatus === 'idle' ||
              listStatus === 'error' ||
              listStatus === 'aborted'
            ) {
              void fetchNext();
            } else if (listStatus === 'loading') {
              abortFetch();
            }
          }}
        >
          {label}
        </Button>
      </div>
    </>
  );
}
