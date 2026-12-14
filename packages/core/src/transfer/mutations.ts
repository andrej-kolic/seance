/**
 * TanStack Query mutations for SOL and token sends: plain objects every client
 * passes to its own `QueryClient`, such as
 * `useMutation(transferMutations.sendSol(client, owner))` in React. Each takes
 * the Kit client that signs and sends, so each client signs its own way: a
 * browser wallet in web, a stored key in a CLI. Why:
 * docs/decisions/0009-wallet-sends-take-the-kit-client.md
 *
 * Each send logs its start and end as `debug` to the `core:transfer:mutations`
 * logger (`sending SOL`, `sent SOL`), and a failure as `error`
 * (`SOL send failed Error: User rejected the request.`) before throwing it.
 * Like `api.ts`, it logs no address, amount or signature.
 */

import { getLogger } from '@repo/commons';
import type {
  ClientWithPayer,
  ClientWithTransactionSending,
  Address,
  Signature,
} from '@solana/kit';
import type { MutationOptions, QueryClient } from '@tanstack/query-core';
import { accountKeys } from '../account/queries';
import type { TokenHolding } from '../account/token-holding';
import type { SolanaConnection } from '../solana/connection';
import { errorForLog } from '../solana/errors';
import type { SolanaNetwork } from '../solana/networks';
import { solTransferInstructionPlan, type SolTransfer } from './sol-transfer';
import {
  tokenTransferInstructionPlan,
  type TokenTransfer,
} from './token-transfer';
import { transferKeys } from './queries';

const log = getLogger('core:transfer:mutations');

/**
 * A Kit client that signs with `payer` and sends through `connection`, one
 * network's. Only `sendTransaction` is needed: a client built by hand,
 * without Kit's plugins, need not implement the rest.
 */
export type SendClient = ClientWithPayer &
  Pick<ClientWithTransactionSending, 'sendTransaction'> & {
    readonly connection: SolanaConnection;
  };

function refetchAfterSend(
  queryClient: QueryClient,
  network: SolanaNetwork,
  owner: Address,
) {
  return [
    queryClient.invalidateQueries({
      queryKey: accountKeys.balance(network, owner),
    }),
    queryClient.invalidateQueries({
      queryKey: accountKeys.transactions(network, owner),
    }),
  ];
}

/**
 * Mutation keys, so a client can tell that a send is running outside the
 * component that started it, such as this in React:
 *
 * ```ts
 * useIsMutating({
 *   mutationKey: transferMutationKeys.sendSol(network, owner),
 * });
 * ```
 */
export const transferMutationKeys = {
  /** A SOL send from `owner`, such as `['send-sol', 'devnet', '7xKX…']`. */
  sendSol: (network: SolanaNetwork, owner: Address) =>
    ['send-sol', network, owner] as const,
  /** A send of the token `mint` from `owner`. */
  sendToken: (network: SolanaNetwork, owner: Address, mint: Address) =>
    ['send-token', network, owner, mint] as const,
};

export const transferMutations = {
  /**
   * Sends a SOL transfer from `owner`, the address `client.payer` signs for,
   * and resolves with its signature once the network confirms it. Then the
   * balances of both sides and `owner`'s recent transactions reload.
   */
  sendSol: (client: SendClient, owner: Address) =>
    ({
      mutationKey: transferMutationKeys.sendSol(
        client.connection.network,
        owner,
      ),
      mutationFn: async (transfer: SolTransfer) => {
        log.debug('sending SOL');
        try {
          const result = await client.sendTransaction(
            solTransferInstructionPlan(client.payer, transfer),
          );
          log.debug('sent SOL');
          return result.context.signature;
        } catch (error) {
          log.error('SOL send failed', errorForLog(error));
          throw error;
        }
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
          ...refetchAfterSend(context.client, client.connection.network, owner),
          context.client.invalidateQueries({
            queryKey: accountKeys.balance(
              client.connection.network,
              destination,
            ),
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
      mutationKey: transferMutationKeys.sendToken(
        client.connection.network,
        owner,
        holding.mint,
      ),
      mutationFn: async (transfer: TokenTransfer) => {
        log.debug('sending token');
        try {
          const result = await client.sendTransaction(
            await tokenTransferInstructionPlan(client.payer, holding, transfer),
          );
          log.debug('sent token');
          return result.context.signature;
        } catch (error) {
          log.error('token send failed', errorForLog(error));
          throw error;
        }
      },
      // Also after a failure: a send that timed out may still have landed.
      // Without throwOnError, so a failed reload never fails a confirmed send.
      onSettled: (_signature, _error, _transfer, _onMutateResult, context) =>
        Promise.all([
          ...refetchAfterSend(context.client, client.connection.network, owner),
          context.client.invalidateQueries({
            queryKey: accountKeys.tokens(client.connection.network, owner),
          }),
          context.client.invalidateQueries({
            queryKey: transferKeys.tokenRecipients(client.connection.network),
          }),
        ]),
    }) satisfies MutationOptions<Signature, Error, TokenTransfer>,
};
