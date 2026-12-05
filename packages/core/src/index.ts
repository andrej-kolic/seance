/**
 * Logic shared by every client: API functions, models and stores.
 * Plain TypeScript with no React, DOM or Node APIs, so a web app, mobile app,
 * CLI or MCP server can use it.
 */

export { getBalance, getRecentTransactions } from './wallet/api';
export {
  networkFor,
  networksWithRpc,
  SOLANA_CHAINS,
  SOLANA_NETWORKS,
  type RpcUrls,
  type SolanaNetwork,
} from './wallet/networks';
export { explorerTransactionUrl } from './wallet/explorer';
export { isSignedBy } from './wallet/signing';
export {
  createSettingsStore,
  type Settings,
  type SettingsState,
} from './settings/store';
