/**
 * Logic shared by every client: API functions, models, TanStack Query
 * definitions and stores.
 * Plain TypeScript with no React, DOM or Node APIs, so a web app, mobile app,
 * CLI or MCP server can use it.
 */

export {
  getBalance,
  getRecentTransactions,
  getRentExemptMinimum,
  getTokenAccountRent,
  getTokenHoldings,
  getTokenRecipient,
  getTokenTransferFee,
  getSolTransferFee,
  type RecentTransaction,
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
  parseSolTransfer,
  solRecipientUnchecked,
  solTransferInstructionPlan,
  solTransferRefusal,
  type SolTransfer,
  type SolTransferFacts,
  type SolTransferRefusal,
} from './wallet/sol-transfer';
export {
  createsTokenAccount,
  hasTokensToSend,
  newTokenAccountRent,
  parseTokenTransfer,
  tokenAmountToString,
  tokenTransferInstructionPlan,
  tokenTransferRefusal,
  tokenTransferUnchecked,
  type TokenHolding,
  type TokenRecipient,
  type TokenTransfer,
  type TokenTransferFacts,
  type TokenTransferRefusal,
} from './wallet/token-transfer';
export type { TokenInfo } from './wallet/token-info';
export { walletKeys, walletQueries } from './wallet/queries';
export { getNfts } from './nfts/api';
export { hasNfts, type Nft, type NftPage } from './nfts/nft';
export { nftKeys, nftQueries } from './nfts/queries';
export {
  walletMutationKeys,
  walletMutations,
  type SendClient,
} from './wallet/mutations';
export { parseSolAmount } from './wallet/amount';
export { explorerAddressUrl, explorerTransactionUrl } from './wallet/explorer';
export { faucetUrl } from './wallet/faucet';
export { isSignedBy } from './wallet/signing';
export { rootErrorMessage, unconfirmedSignature } from './wallet/errors';
export { createNetworkStore, type NetworkState } from './wallet/network-store';
export {
  createSettingsStore,
  type Settings,
  type SettingsState,
} from './settings/store';
