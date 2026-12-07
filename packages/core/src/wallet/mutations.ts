/**
 * TanStack Query mutations for the wallet's sends: plain objects every client
 * passes to its own `QueryClient`, such as
 * `useMutation(walletMutations.sendSol(client, owner))` in React. Each takes
 * the Kit client that signs and sends, so each client signs its own way: a
 * browser wallet in web, a stored key in a CLI. Why:
 * docs/decisions/0009-wallet-sends-take-the-kit-client.md
 */

import type {
  ClientWithPayer,
  ClientWithTransactionSending,
  Address,
  Signature,
} from '@solana/kit';
import type { MutationOptions, QueryClient } from '@tanstack/query-core';
import type { SolanaNetwork } from './networks';
import { solTransferInstructionPlan, type SolTransfer } from './sol-transfer';
import {
  tokenTransferInstructionPlan,
  type TokenHolding,
  type TokenTransfer,
} from './token-transfer';
import { walletKeys } from './queries';

/**
 * A Kit client that signs with `payer` and sends through the RPC of
 * `network`, at `rpcUrl`. Only `sendTransaction` is needed: a client built by
 * hand, without Kit's plugins, need not implement the rest.
 */
export type SendClient = ClientWithPayer &
  Pick<ClientWithTransactionSending, 'sendTransaction'> & {
    readonly network: SolanaNetwork;
    readonly rpcUrl: string;
  };

function refetchAfterSend(
  queryClient: QueryClient,
  network: SolanaNetwork,
  owner: Address,
) {
  return [
    queryClient.invalidateQueries({
      queryKey: walletKeys.balance(network, owner),
    }),
    queryClient.invalidateQueries({
      queryKey: walletKeys.transactions(network, owner),
    }),
  ];
}

export const walletMutations = {
  /**
   * Sends a SOL transfer from `owner`, the address `client.payer` signs for,
   * and resolves with its signature once the network confirms it. Then the
   * balances of both sides and `owner`'s recent transactions reload.
   */
  sendSol: (client: SendClient, owner: Address) =>
    ({
      mutationFn: async (transfer: SolTransfer) => {
        const result = await client.sendTransaction(
          solTransferInstructionPlan(client.payer, transfer),
        );
        return result.context.signature;
      },
      // Also after a failure: a send that timed out may still have landed.
      // Without throwOnError, so a failed reload never fails a confirmed send.
      onSettled: (
        _signature,
        _error,
        { destination },
        _onMutateResult,
        context,
      ) =>
        Promise.all([
          ...refetchAfterSend(context.client, client.network, owner),
          context.client.invalidateQueries({
            queryKey: walletKeys.balance(client.network, destination),
          }),
        ]),
    }) satisfies MutationOptions<Signature, Error, SolTransfer>,

  /**
   * Sends a transfer of `holding`'s token from `owner`, and resolves with its
   * signature once the network confirms it. Then `owner`'s balance, tokens
   * and recent transactions reload, and so does every recipient check on the
   * network, since the send may have created a token account.
   */
  sendToken: (client: SendClient, owner: Address, holding: TokenHolding) =>
    ({
      mutationFn: async (transfer: TokenTransfer) => {
        const result = await client.sendTransaction(
          await tokenTransferInstructionPlan(client.payer, holding, transfer),
        );
        return result.context.signature;
      },
      // Also after a failure: a send that timed out may still have landed.
      // Without throwOnError, so a failed reload never fails a confirmed send.
      onSettled: (_signature, _error, _transfer, _onMutateResult, context) =>
        Promise.all([
          ...refetchAfterSend(context.client, client.network, owner),
          context.client.invalidateQueries({
            queryKey: walletKeys.tokens(client.network, owner),
          }),
          context.client.invalidateQueries({
            queryKey: walletKeys.tokenRecipients(client.network),
          }),
        ]),
    }) satisfies MutationOptions<Signature, Error, TokenTransfer>,
};
