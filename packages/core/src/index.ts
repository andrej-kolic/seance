/**
 * Logic shared by every client: API functions, models and stores.
 * Plain TypeScript with no React, DOM or Node APIs, so a web app, mobile app,
 * CLI or MCP server can use it.
 */

export {
  getBalance,
  getRecentTransactions,
  getRentExemptMinimum,
  getTokenAccounts,
  getTransferFee,
} from './wallet/api';
export {
  networkFor,
  networksWithRpc,
  SOLANA_CHAINS,
  SOLANA_NETWORKS,
  type RpcUrls,
  type SolanaNetwork,
} from './wallet/networks';
export {
  FEE_PER_SIGNATURE,
  parseTransfer,
  recipientCheckPending,
  transferRefusal,
  type Transfer,
  type TransferFacts,
  type TransferRefusal,
} from './wallet/transfer';
export { parseSolAmount } from './wallet/amount';
export { explorerAddressUrl, explorerTransactionUrl } from './wallet/explorer';
export { isSignedBy } from './wallet/signing';
export { rootErrorMessage } from './wallet/errors';
export {
  createSettingsStore,
  type Settings,
  type SettingsState,
} from './settings/store';
