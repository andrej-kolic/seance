/**
 * A client for the one method of the Digital Asset Standard (DAS) API that
 * the app calls, `getAssetsByOwner`; `./dto.ts` parses its reply. No published
 * DAS client works with `@solana/kit`, so this one is built from Kit's parts,
 * as the Solana Foundation's DAS template does (app/lib/das/das-rpc.ts):
 * docs/decisions/0012-nfts-through-das.md
 */

import {
  createJsonRpcApi,
  createRpc,
  getSolanaErrorFromJsonRpcError,
  type Address,
  type RpcTransport,
} from '@solana/kit';
import * as z from 'zod';

/** The params of `getAssetsByOwner`, one named object as DAS takes them. */
interface GetAssetsByOwnerParams {
  readonly ownerAddress: Address;
  /** Counted from 1. */
  readonly page: number;
  readonly limit: number;
  readonly options?: {
    /** Adds each collection's name to its `grouping` entry. */
    readonly showCollectionMetadata?: boolean;
  };
}

// `assetsPageSchema` in ./dto.ts parses the reply, so it is `unknown` here.
// oxlint-disable-next-line typescript/consistent-type-definitions -- createJsonRpcApi needs an index signature, which an interface lacks
type DasApi = {
  getAssetsByOwner(params: GetAssetsByOwnerParams): unknown;
};

const rpcReplySchema = z.looseObject({
  result: z.unknown().optional(),
  error: z.unknown().optional(),
});

/**
 * A DAS client that sends through `transport`, a connection's (see
 * `SolanaConnection`), so a mocked network answers it too. A failed request
 * throws a `SolanaError`, as Kit's own RPC client does:
 *
 * ```ts
 * await createDasRpc(connection.transport)
 *   .getAssetsByOwner({ ownerAddress, page: 1, limit: 12 })
 *   .send();
 * ```
 */
export function createDasRpc(transport: RpcTransport) {
  const api = createJsonRpcApi<DasApi>({
    // Kit puts a call's arguments in an array; DAS takes the one object.
    requestTransformer: (request) => ({
      ...request,
      params: Array.isArray(request.params) ? request.params[0] : undefined,
    }),
    responseTransformer: (response) => {
      const { result, error } = rpcReplySchema.parse(response);
      if (error !== undefined) throw getSolanaErrorFromJsonRpcError(error);
      return result;
    },
  });
  return createRpc({ api, transport });
}
