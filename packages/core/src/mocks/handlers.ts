/**
 * MSW handlers for every fake API, with no browser or Node code, so every
 * environment's setup (`./msw-browser.ts`, `./msw-node.ts`, a later mobile one)
 * shares them. Each feature's handlers are in its own folder, as
 * `../<feature>/mocks.ts`.
 */

import { walletHandlers } from '../wallet/mocks';

export { resetBalances, RPC_METHODS } from '../wallet/mocks';

/**
 * Creates every fake API at `baseUrl`. Use the same `baseUrl` as the API
 * functions.
 */
export function createHandlers(baseUrl: string) {
  return [...walletHandlers(baseUrl)];
}
