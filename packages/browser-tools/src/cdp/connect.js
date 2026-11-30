import { chromium } from 'playwright-core';
import { resolveCdpEndpoint } from './http.js';

/**
 * Connect to an existing Chrome instance over CDP.
 *
 * Follows the same connection pattern as
 * packages/browser-capture/bin/browser-capture.js:
 * uses chromium.connectOverCDP with the DevTools HTTP endpoint.
 *
 * The caller is responsible for calling browser.close() after use — this helper
 * is stateless and does not maintain a persistent session.
 *
 * @param {number} [port] - Remote debugging port (default: CHROME_DEBUG_PORT
 *   env or 9222)
 * @param {string} [host] - Remote debugging host (default: CHROME_DEBUG_HOST
 *   env or localhost)
 * @returns {Promise<import('playwright-core').Browser>}
 */
export async function connectOverCDP(port, host) {
  return chromium.connectOverCDP(resolveCdpEndpoint(port, host).baseUrl);
}
