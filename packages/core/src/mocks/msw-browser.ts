/**
 * Runs the mocked API in a browser page, through MSW's service worker
 * (`mockServiceWorker.js`, served by the app).
 */

import { setupWorker } from 'msw/browser';
import type { MockUrls } from './handlers';

type StartOptions = Parameters<ReturnType<typeof setupWorker>['start']>[0];

/**
 * An MSW worker answering the mocked API at the addresses in `urls`; call
 * `start()` on it.
 */
export function createWorker(urls: MockUrls) {
  const worker = setupWorker();
  return {
    async start(options?: StartOptions): Promise<void> {
      await worker.start(options);
      // The handlers import Kit, and Kit keeps the WebSocket it finds when it
      // loads. Import them only after start() swaps in MSW's WebSocket, or a
      // send's confirmation goes to a real socket and never comes back.
      const { createHandlers } = await import('./handlers');
      worker.use(...createHandlers(urls));
    },
  };
}
