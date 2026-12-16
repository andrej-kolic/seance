import { getLogger } from '@repo/commons';
import { useEffect, useEffectEvent, useRef } from 'react';

const log = getLogger('ui:dynamic-list:hooks');

export type ListStatus = 'idle' | 'loading' | 'aborted' | 'error' | 'done';

interface ListObserverOptions {
  listStatus: ListStatus;
  fetchNext: () => Promise<void>;
  abortFetch: () => void;
}

/**
 * Watches the list container with an IntersectionObserver: shows items as they
 * scroll into view, and calls fetchNext when the trigger button does. Rebuilds
 * the observer whenever listStatus or abortFetch changes: each time, and on
 * unmount, it disconnects the old one and calls abortFetch, which cancels an
 * in-flight load. Returns the ref to put on the container.
 */
export function useListObserver({
  listStatus,
  fetchNext,
  abortFetch,
}: ListObserverOptions) {
  const containerRef = useRef<HTMLDivElement>(null);

  const doFetch = useEffectEvent(async () => {
    if (listStatus === 'loading') return;
    await fetchNext();
  });

  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;

    const options: IntersectionObserverInit = {
      root: container,
      rootMargin: '0px',
      threshold: 1,
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const element = entry.target;
        if (entry.isIntersecting) {
          if (element.matches('[data-list-trigger]')) {
            log.debug('trigger is visible, loading more items');
            void doFetch();
          } else {
            element.setAttribute('data-visible', '');
          }
        } else {
          element.removeAttribute('data-visible');
        }
      });
    }, options);

    const items = container.querySelectorAll('[data-list-item]');
    items.forEach((item) => {
      observer.observe(item);
    });

    if (listStatus === 'idle') {
      const trigger = container.querySelector('[data-list-trigger]');
      if (trigger) observer.observe(trigger);
    }

    return () => {
      observer.disconnect();
      abortFetch();
    };
  }, [listStatus, abortFetch]);

  return containerRef;
}
