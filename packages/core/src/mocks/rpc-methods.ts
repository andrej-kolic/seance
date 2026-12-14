/**
 * Every RPC method the fake answers, with no MSW code, so both the MSW
 * handlers (`./handlers.ts`) and the in-memory connection (`./connection.ts`)
 * answer from one table. Each feature keeps its methods in its own folder; a
 * Solana RPC method is an entry in that feature's table, such as `NFT_METHODS`.
 */

import { NFT_METHODS } from '../nfts/mocks';
import { SOLANA_METHODS } from '../solana/mocks/methods';

/** Every feature's fake RPC methods, answered on each network. */
export const RPC_METHOD_TABLE = { ...SOLANA_METHODS, ...NFT_METHODS };
