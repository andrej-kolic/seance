import { isJsonRpcPayload } from '@solana/kit';
import { ws } from 'msw';
import { CONTEXT, isSent } from './fake-ledger';
import type { SolanaNetwork } from '../networks';

/**
 * The fake RPC's WebSocket, at `rpcUrl` with `ws` for `http`, which must be
 * absolute. It accepts every subscription and confirms each signature it was
 * sent at once; nothing else is ever notified.
 */
export function subscriptionsHandler(network: SolanaNetwork, rpcUrl: string) {
  const link = ws.link(rpcUrl.replace(/^http/, 'ws'));
  let nextSubscription = 1;
  return link.addEventListener('connection', ({ client }) => {
    client.addEventListener('message', (event) => {
      if (typeof event.data !== 'string') return;
      let body: unknown;
      try {
        body = JSON.parse(event.data);
      } catch {
        return;
      }
      if (!isJsonRpcPayload(body) || !('id' in body)) return;
      const { id, method, params } = body;
      const reply = (result: unknown) =>
        client.send(JSON.stringify({ jsonrpc: '2.0', id, result }));

      if (method.endsWith('Unsubscribe')) {
        reply(true);
        return;
      }
      if (!method.endsWith('Subscribe')) return;
      const subscription = nextSubscription++;
      reply(subscription);
      const signature: unknown = Array.isArray(params) ? params[0] : undefined;
      if (
        method === 'signatureSubscribe' &&
        typeof signature === 'string' &&
        isSent(network, signature)
      ) {
        client.send(
          JSON.stringify({
            jsonrpc: '2.0',
            method: 'signatureNotification',
            params: {
              subscription,
              result: { context: CONTEXT, value: { err: null } },
            },
          }),
        );
      }
    });
  });
}
