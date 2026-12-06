/**
 * The mocked RPC for jsdom tests, at the build's RPC addresses. A test file
 * imports it before any other module: it starts listening before it loads
 * Kit, whose browser build reads `globalThis.WebSocket` once, when it loads,
 * while MSW intercepts WebSockets by replacing `globalThis.WebSocket` on
 * `listen()`. Loaded the other way round, a send's confirmation would open a
 * real WebSocket.
 */

import { setupServer } from 'msw/node';

/**
 * The server; `resetRpcHandlers` puts back its handlers after a test, and it
 * closes after the file's last test.
 */
export const server = setupServer();
server.listen({ onUnhandledFrame: 'error' });
// A request still running when the file's tests end, such as a refetch after
// the last test, would otherwise get its response after jsdom is torn down:
// MSW then reads `XMLHttpRequest`, which is gone, and Vitest reports a
// ReferenceError as an unhandled error. Closed, the server drops it instead.
afterAll(() => {
  server.close();
});

const { createHandlers } = await import('@repo/core/mocks/handlers');
const { rpcUrls } = await import('../src/config/rpc');
const handlers = createHandlers({ rpcUrls });
server.use(...handlers);

/** Drops the handlers a test added with `server.use`. */
export function resetRpcHandlers(): void {
  server.resetHandlers(...handlers);
}
