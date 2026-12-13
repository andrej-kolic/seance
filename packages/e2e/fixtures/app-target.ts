/**
 * Every E2E test imports `test` and `expect` from this file, not from
 * Playwright.
 * This file adds three things to each test:
 * 1. `appTarget`: the URL of the app being tested.
 * 2. `blockSentry`: it stops requests to Sentry, so tests never send anything
 *    to a real Sentry project.
 * 3. `network`: a fake Solana RPC per network, so tests don't need a real one.
 */

import { defineNetworkFixture, type NetworkFixture } from '@msw/playwright';
import { expect, test as base } from '@playwright/test';
import {
  createHandlers,
  resetBalances,
  resetNfts,
  resetTokens,
  resetTransactions,
  RPC_METHODS,
} from '@repo/core/mocks/handlers';
import type { AppTargets } from '@repo/dev-tools/config/app-port';
import { http, HttpResponse } from 'msw';
import { RPC_URLS } from '../lib/rpc-urls';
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

// Every address the app calls that isn't the mock inside it: in the in-app mock
// run, mainnet's placeholder on a features build, or a network left as a URL.
const answeredRpcUrls = Object.fromEntries(
  Object.entries(RPC_URLS).filter(
    ([, rpcUrl]) => rpcUrl !== undefined && rpcUrl !== 'mock',
  ),
);

// Built once per worker, not per test: msw's `ws.link` adds a listener to one
// BroadcastChannel the whole process shares and never removes it, so building
// them in every test piles up listeners and Node warns at 11.
const mockHandlers = createHandlers({ rpcUrls: answeredRpcUrls });

interface AppTargetFixtures {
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
   * The fake RPC, at each address in `RPC_URLS` that isn't `mock`. It is on
   * in every test. If the app sends a request that it doesn't support, the
   * test fails.
   * To change one reply, call `network.use(...)`.
   * Every account starts with 1.5 SOL on every network; to give one another
   * balance, call `resetBalances({ [address]: lamports })`, or
   * `resetBalances({}, { testnet: { [address]: lamports } })` for one
   * network. Every account also has three sample transactions;
   * `resetTransactions` gives one others the same way. Every account also
   * holds two sample tokens, and `resetTokens` gives one others the same way:
   * `resetTokens({ [address]: [] })` leaves it with none. Every account
   * holds four sample NFTs on devnet and mainnet, and `resetNfts` gives one
   * others: `resetNfts({ [address]: [] })` leaves it with none. To fail one RPC
   * method, call `network.use(failRpcMethod(url, method))`.
   */
  network: NetworkFixture;
}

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
      // Tests share these balances, transactions, tokens and NFTs, so reset
      // them. Otherwise one test's would show up in the next test.
      resetBalances();
      resetTransactions();
      resetTokens();
      resetNfts();

      const unknownRequests: string[] = [];
      const network = defineNetworkFixture({
        context,
        // Without this, the fake RPC ignores addresses that look like files,
        // such as /unknown.json.
        skipAssetRequests: false,
        handlers: [
          // Every RPC method is a POST to the network's address itself, which
          // the catch-all below misses, and the mock answers an unknown one.
          // Returns nothing, so the mock still answers.
          ...Object.values(answeredRpcUrls).map((rpcUrl) =>
            http.post(rpcUrl, async ({ request }) => {
              const method = await rpcMethod(request);
              if (!RPC_METHODS.includes(method))
                unknownRequests.push(`RPC ${method}`);
            }),
          ),
          ...mockHandlers,
          // We don't use the library's `onUnhandledFrame: 'error'` because it
          // also blocks the app's own page and files.
          ...Object.values(answeredRpcUrls).map((rpcUrl) =>
            http.all(`${rpcUrl}/*`, ({ request }) => {
              unknownRequests.push(`${request.method} ${request.url}`);
              return new HttpResponse(null, { status: 501 });
            }),
          ),
        ],
      });
      await network.enable();
      await use(network);
      await network.disable();

      expect(
        unknownRequests,
        'RPC requests the mock has no handler for',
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
