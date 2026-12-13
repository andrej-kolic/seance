/**
 * The NFT feature's RPC call. Like the wallet's calls, it logs its start and
 * end as `debug` to the `core:nfts:api` logger (`loading NFTs`, `loaded
 * NFTs`), and a failed request as `error` before throwing it.
 */

import { getLogger } from '@repo/commons';
import type { Address } from '@solana/kit';
import { errorForLog } from '../wallet/errors';
import { createDasRpc } from './das';
import { assetsPageSchema } from './dto';
import { NFTS_PER_PAGE, toNft, type NftPage } from './nft';

const log = getLogger('core:nfts:api');

/**
 * Page `page` of the NFTs that the account at `accountAddress` holds, counted
 * from 1, 12 to a page, in the order the RPC gives them; see `Nft`. Only an
 * RPC with the DAS API answers: on testnet it fails (`hasNfts`).
 * @throws when the request fails, the RPC replies with an error, or its reply
 *   is not a page of DAS assets
 */
export async function getNfts(
  rpcUrl: string,
  accountAddress: Address,
  page: number,
): Promise<NftPage> {
  log.debug('loading NFTs');
  let reply: unknown;
  try {
    reply = await createDasRpc(rpcUrl)
      .getAssetsByOwner({
        ownerAddress: accountAddress,
        page,
        limit: NFTS_PER_PAGE,
        options: { showCollectionMetadata: true },
      })
      .send();
  } catch (error) {
    // No address or RPC URL in the log: see ../wallet/api.ts.
    log.error('getAssetsByOwner failed', errorForLog(error));
    throw error;
  }
  const { items } = assetsPageSchema.parse(reply);
  log.debug('loaded NFTs', items.length);
  return {
    nfts: items.map(toNft),
    hasNextPage: items.length === NFTS_PER_PAGE,
  };
}
