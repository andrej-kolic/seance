/**
 * Runs the mocked API in a browser page, through MSW's service worker
 * (`mockServiceWorker.js`, served by the app).
 */

import { setupWorker } from 'msw/browser';
import { createHandlers, type MockUrls } from './handlers';

/**
 * An MSW worker answering the mocked API at the addresses in `urls`; call
 * `start()` on it.
 */
export function createWorker(urls: MockUrls) {
  return setupWorker(...createHandlers(urls));
}
