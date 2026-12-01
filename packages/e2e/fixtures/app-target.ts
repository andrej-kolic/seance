/**
 * Every E2E test imports `test` and `expect` from this file, not from
 * Playwright.
 * This file adds three things to each test:
 * 1. `appTarget`: the URL of the app being tested.
 * 2. `blockSentry`: it stops requests to Sentry, so tests never send anything
 *    to a real Sentry project.
 * 3. `network`: a fake API, so tests don't need a real one.
 */

import { defineNetworkFixture, type NetworkFixture } from '@msw/playwright';
import { expect, test as base } from '@playwright/test';
import {
  createHandlers,
  resetBalances,
  RPC_METHODS,
} from '@repo/core/mocks/handlers';
import type { AppTargets } from '@repo/dev-tools/config/app-port';
import { http, HttpResponse } from 'msw';
import { API_URL, IN_APP_MOCK } from '../lib/api-url';
import { resolvePreviewAppTarget } from '../lib/resolve-preview-target';
import { SENTRY_ENVELOPE, SENTRY_REPLY } from '../lib/sentry-spans';

// The JSON-RPC method a request asks for, or a note saying it has none.
async function rpcMethod(request: Request): Promise<string> {
  let body: unknown;
  try {
    body = await request.clone().json();
  } catch {
    return '(a body that is not JSON)';
  }
  return typeof body === 'object' &&
    body !== null &&
    'method' in body &&
    typeof body.method === 'string'
    ? body.method
    : '(no method)';
}

type AppTargetFixtures = {
  /**
   * The preview under test: its URL and port, from `TARGET_URL` or the
   * `BUNDLER` app's `previewPort`.
   */
  appTarget: AppTargets;
  /**
   * Runs in every test without being asked for: answers each request to Sentry
   * with HTTP 200 in the browser.
   */
  blockSentry: void;
  /**
   * The fake API. It is on in every test. If the app sends a request that it
   * doesn't support, the test fails.
   * To change one endpoint's reply, call `network.use(...)`.
   * Every account starts with 1.5 SOL; to give one another balance, call
   * `resetBalances({ [address]: lamports })`.
   */
  network: NetworkFixture;
};

/**
 * Playwright's `test` plus `appTarget`, `blockSentry` and `network`. Import
 * this in every test, never Playwright's own `test`.
 */
export const test = base.extend<AppTargetFixtures>({
  // Playwright requires object destructuring for fixture dependencies.
  // eslint-disable-next-line no-empty-pattern -- no upstream fixtures
  appTarget: async ({}, use) => {
    await use(resolvePreviewAppTarget());
  },
  // On the browser context, which still sees requests once the mocked API's
  // service worker runs on the page.
  // `captureSentrySpans` adds its own context route later, and the route added
  // last runs first.
  blockSentry: [
    async ({ context }, use) => {
      await context.route(SENTRY_ENVELOPE, (route) =>
        route.fulfill(SENTRY_REPLY),
      );
      await use();
    },
    { auto: true },
  ],
  network: [
    async ({ context }, use) => {
      // Tests share these balances, so reset them. Otherwise one test's
      // balances would show up in the next test.
      resetBalances();

      const unknownRequests: string[] = [];
      const network = defineNetworkFixture({
        context,
        // Without this, the fake API ignores addresses that look like files,
        // such as /unknown.json.
        skipAssetRequests: false,
        handlers: IN_APP_MOCK
          ? []
          : [
              // Every RPC method is a POST to API_URL itself, which the
              // catch-all below misses, and the mock answers an unknown one.
              // Returns nothing, so the mock still answers.
              http.post(API_URL, async ({ request }) => {
                const method = await rpcMethod(request);
                if (!RPC_METHODS.includes(method))
                  unknownRequests.push(`RPC ${method}`);
              }),
              ...createHandlers(API_URL),
              // We don't use the library's `onUnhandledFrame: 'error'` because
              // it also blocks the app's own page and files.
              http.all(`${API_URL}/*`, ({ request }) => {
                unknownRequests.push(`${request.method} ${request.url}`);
                return new HttpResponse(null, { status: 501 });
              }),
            ],
      });
      await network.enable();
      await use(network);
      await network.disable();

      expect(
        unknownRequests,
        'API requests the mock has no handler for',
      ).toEqual([]);
    },
    { auto: true },
  ],
});

/**
 * Playwright's own `expect`, re-exported so a test imports `test` and `expect`
 * from one place.
 */
export { expect } from '@playwright/test';
