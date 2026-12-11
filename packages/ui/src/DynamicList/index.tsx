import type { ReactNode } from 'react';
import { useListObserver, type ListStatus } from './hooks';

import './styles.css';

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

  const containerRef = useListObserver({ listStatus, fetchNext, abortFetch });

  return (
    <>
      {/* <div>status: {listStatus}</div> */}

      <div className="DynamicList" ref={containerRef} data-testid={dataTestId}>
        <ol>
          {items.map((item: ListItem) => (
            <li key={item.id} className="DynamicList__item">
              {item.content}
            </li>
          ))}
        </ol>

        <button
          className={[
            'DynamicList__trigger',
            listStatus === 'idle'
              ? 'DynamicList__trigger--idle'
              : listStatus === 'aborted'
                ? 'DynamicList__trigger--aborted'
                : listStatus === 'loading'
                  ? 'DynamicList__trigger--loading'
                  : listStatus === 'error'
                    ? 'DynamicList__trigger--error'
                    : 'DynamicList__trigger--done',
          ].join(' ')}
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
          {listStatus === 'loading'
            ? 'Abort load...'
            : listStatus === 'idle'
              ? 'Load more'
              : listStatus === 'aborted'
                ? 'Retry'
                : listStatus === 'error'
                  ? 'Retry'
                  : 'No more items'}
        </button>
      </div>
    </>
  );
}
