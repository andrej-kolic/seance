import {
  SOLANA_DEVNET_CHAIN,
  SOLANA_MAINNET_CHAIN,
  SOLANA_TESTNET_CHAIN,
  type SolanaChain,
} from '@solana/wallet-standard-chains';

/**
 * The Solana networks the app can use, in the order the page lists them. Each
 * build gives the app an RPC address per network:
 * docs/decisions/0005-page-picks-the-solana-network.md
 */
export const SOLANA_NETWORKS = ['devnet', 'testnet', 'mainnet'] as const;

export type SolanaNetwork = (typeof SOLANA_NETWORKS)[number];

/** The name a wallet gives each network, such as `solana:devnet`. */
export const SOLANA_CHAINS = {
  devnet: SOLANA_DEVNET_CHAIN,
  testnet: SOLANA_TESTNET_CHAIN,
  mainnet: SOLANA_MAINNET_CHAIN,
} as const satisfies Record<SolanaNetwork, SolanaChain>;

/** An RPC address per network, for the networks that have one. */
export type RpcUrls = Readonly<Partial<Record<SolanaNetwork, string>>>;

/**
 * The networks that have an entry in `byNetwork`, such as an RPC address or a
 * connection, in the page's order.
 */
export function networksWithRpc(
  byNetwork: Readonly<Partial<Record<SolanaNetwork, unknown>>>,
): SolanaNetwork[] {
  return SOLANA_NETWORKS.filter((network) => byNetwork[network] !== undefined);
}
