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

/** The networks that have an address in `rpcUrls`, in the page's order. */
export function networksWithRpc(rpcUrls: RpcUrls): SolanaNetwork[] {
  return SOLANA_NETWORKS.filter((network) => rpcUrls[network] !== undefined);
}

/**
 * The `saved` network and its address in `rpcUrls`, or devnet's when
 * `rpcUrls` has no address for it. The caller keeps the saved choice, so a
 * client that has an address for it uses it again.
 */
export function networkFor(
  saved: SolanaNetwork,
  rpcUrls: RpcUrls & Readonly<{ devnet: string }>,
): { network: SolanaNetwork; rpcUrl: string } {
  const rpcUrl = rpcUrls[saved];
  return rpcUrl === undefined
    ? { network: 'devnet', rpcUrl: rpcUrls.devnet }
    : { network: saved, rpcUrl };
}
