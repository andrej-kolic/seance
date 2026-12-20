/**
 * The NFT feature's RPC call. Like the account's calls, it logs its start and
 * end as `debug` to the `core:nfts:api` logger (`loading NFTs`, `loaded
 * NFTs`), and a failed request as `error` before throwing it.
 */

import { getLogger } from '@repo/commons';
import type { Address } from '@solana/kit';
import type { SolanaConnection } from '../solana/connection';
import { sendRpc } from '../solana/rpc';
import { createDasRpc } from './das';
import { assetsPageSchema } from './dto';
import { NFTS_PER_PAGE, toNft, type NftPage } from './nft';

const log = getLogger('core:nfts:api');

/**
 * Page `page` of the NFTs that the account at `accountAddress` holds, counted
 * from 1, 24 to a page (`NFTS_PER_PAGE`), in the order the RPC gives them;
 * see `Nft`. Only an RPC with the DAS API answers: on testnet it fails
 * (`hasNfts`).
 * @throws when the request fails, the RPC replies with an error, or its reply
 *   is not a page of DAS assets
 */
export async function getNfts(
  connection: SolanaConnection,
  accountAddress: Address,
  page: number,
): Promise<NftPage> {
  log.debug('loading NFTs');
  const reply = await sendRpc(
    log,
    'getAssetsByOwner',
    createDasRpc(connection.transport).getAssetsByOwner({
      ownerAddress: accountAddress,
      page,
      limit: NFTS_PER_PAGE,
      options: { showCollectionMetadata: true },
    }),
  );
  const { items } = assetsPageSchema.parse(reply);
  log.debug('loaded NFTs', items.length);
  return {
    nfts: items.map(toNft),
    hasNextPage: items.length === NFTS_PER_PAGE,
  };
}
