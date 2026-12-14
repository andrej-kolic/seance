import { ws } from 'msw';
import type { SolanaNetwork } from '../networks';
import { answerSubscriptionMessage } from './rpc-subscriptions';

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
      for (const answer of answerSubscriptionMessage(
        network,
        event.data,
        () => nextSubscription++,
      )) {
        client.send(answer);
      }
    });
  });
}
