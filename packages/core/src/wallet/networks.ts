/**
 * The Solana networks the app can use, in the order the page lists them. Each
 * build gives the app an RPC address per network:
 * docs/decisions/0005-page-picks-the-solana-network.md
 */
export const SOLANA_NETWORKS = ['devnet', 'testnet', 'mainnet'] as const;

export type SolanaNetwork = (typeof SOLANA_NETWORKS)[number];

/** An RPC address per network, for the networks that have one. */
export type RpcUrls = Readonly<Partial<Record<SolanaNetwork, string>>>;
