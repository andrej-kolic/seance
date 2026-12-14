/**
 * The fake RPC's subscriptions as an in-memory Kit client, for the in-app
 * mock: no WebSocket, so it works however early the page loaded Kit, which
 * keeps the `WebSocket` it finds when it loads.
 */

import {
  createRpcSubscriptionsTransportFromChannelCreator,
  createSolanaRpcSubscriptionsFromTransport,
  getDataPublisherFromEventEmitter,
  getRpcSubscriptionsChannelWithBigIntJSONSerialization,
  isJsonRpcPayload,
  type RpcSubscriptionsChannel,
  type TypedEventTarget,
} from '@solana/kit';
import type { SolanaNetwork } from '../networks';
import { CONTEXT, isSent } from './fake-ledger';

/**
 * The fake RPC's answers to one WebSocket message, `data`, as the strings to
 * send back: none for a message it ignores, the subscription id for a
 * `…Subscribe`, and also a `signatureNotification` for a `signatureSubscribe`
 * of a signature it was sent. `nextSubscription` hands out the ids of one
 * connection.
 */
export function answerSubscriptionMessage(
  network: SolanaNetwork,
  data: unknown,
  nextSubscription: () => number,
): string[] {
  if (typeof data !== 'string') return [];
  let body: unknown;
  try {
    body = JSON.parse(data);
  } catch {
    return [];
  }
  if (!isJsonRpcPayload(body) || !('id' in body)) return [];
  const { id, method, params } = body;
  const reply = (result: unknown) =>
    JSON.stringify({ jsonrpc: '2.0', id, result });

  if (method.endsWith('Unsubscribe')) return [reply(true)];
  if (!method.endsWith('Subscribe')) return [];
  const subscription = nextSubscription();
  const answers = [reply(subscription)];
  const signature: unknown = Array.isArray(params) ? params[0] : undefined;
  if (
    method === 'signatureSubscribe' &&
    typeof signature === 'string' &&
    isSent(network, signature)
  ) {
    answers.push(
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
  return answers;
}

// One connection to the fake RPC: each message sent gets its answers a task
// later, as from a real socket, so Kit is listening by then.
function createChannel(
  network: SolanaNetwork,
): RpcSubscriptionsChannel<string, string> {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only this function dispatches on it, and only 'message' events with a string
  const target = new EventTarget() as TypedEventTarget<{
    error: CustomEvent<never>;
    message: CustomEvent<string>;
  }>;
  let nextSubscription = 1;
  return {
    ...getDataPublisherFromEventEmitter(target),
    send(message) {
      const answers = answerSubscriptionMessage(
        network,
        message,
        () => nextSubscription++,
      );
      setTimeout(() => {
        for (const answer of answers) {
          target.dispatchEvent(new CustomEvent('message', { detail: answer }));
        }
      });
      return Promise.resolve();
    },
  };
}

/**
 * The fake RPC's subscriptions on `network`, which confirm each signature the
 * fake RPC was sent, such as a send through the in-app mock.
 */
export function createMockRpcSubscriptions(network: SolanaNetwork) {
  return createSolanaRpcSubscriptionsFromTransport(
    createRpcSubscriptionsTransportFromChannelCreator(() =>
      Promise.resolve(
        getRpcSubscriptionsChannelWithBigIntJSONSerialization(
          createChannel(network),
        ),
      ),
    ),
  );
}
