/**
 * Runs the mocked API in Node, for tests: MSW intercepts `fetch` in the
 * process.
 */

import { setupServer } from 'msw/node';
import { createHandlers, type MockUrls } from './handlers';

/**
 * An MSW server answering the mocked API at the addresses in `urls`, which
 * must be absolute; call `listen()` on it.
 */
export function createServer(urls: MockUrls) {
  return setupServer(...createHandlers(urls));
}
