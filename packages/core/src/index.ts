/**
 * Logic shared by every client: API functions, models, TanStack Query
 * definitions and stores.
 * Plain TypeScript with no React, DOM or Node APIs, so a web app, mobile app,
 * CLI or MCP server can use it.
 */

export {
  networksWithRpc,
  SOLANA_CHAINS,
  SOLANA_NETWORKS,
  type RpcUrls,
  type SolanaNetwork,
} from './solana/networks';
export {
  connectionFor,
  realConnection,
  type SolanaConnection,
  type SolanaConnections,
} from './solana/connection';
export { createNetworkStore, type NetworkState } from './solana/network-store';
export { rootErrorMessage, unconfirmedSignature } from './solana/errors';
export { explorerAddressUrl, explorerTransactionUrl } from './solana/explorer';
export { FEE_PER_SIGNATURE } from './solana/rules';
export {
  getBalance,
  getTokenHoldings,
  getTransactionPage,
  getTransfer,
  TRANSACTION_PAGE_SIZE,
  type RecentTransaction,
  type TransactionCursor,
  type TransactionPage,
} from './account/api';
export {
  transferAmountToString,
  type Transfer,
  type TransferToken,
} from './account/transfer';
export { accountKeys, accountQueries } from './account/queries';
export {
  tokenAmountToString,
  type TokenHolding,
} from './account/token-holding';
export type { TokenInfo } from './account/token-info';
export { faucetUrl } from './account/faucet';
export {
  getRentExemptMinimum,
  getSolRecipient,
  getSolTransferFee,
  getTokenAccountRent,
  getTokenRecipient,
  getTokenTransferFee,
} from './transfer/api';
export { transferKeys, transferQueries } from './transfer/queries';
export {
  transferMutationKeys,
  transferMutations,
  type SendClient,
} from './transfer/mutations';
export { parseSolAmount } from './transfer/amount';
export {
  parseSolTransfer,
  solTransferInstructionPlan,
  solTransferRefusal,
  type SolRecipient,
  type SolTransfer,
  type SolTransferFacts,
  type SolTransferRefusal,
} from './transfer/sol-transfer';
export {
  createsTokenAccount,
  hasTokensToSend,
  newTokenAccountRent,
  parseTokenTransfer,
  tokenTransferInstructionPlan,
  tokenTransferRefusal,
  tokenTransferUnchecked,
  type TokenRecipient,
  type TokenTransfer,
  type TokenTransferFacts,
  type TokenTransferRefusal,
} from './transfer/token-transfer';
export { isSignedBy } from './sign/signing';
export { getNfts } from './nfts/api';
export { hasNfts, type Nft, type NftPage } from './nfts/nft';
export { nftKeys, nftQueries } from './nfts/queries';
export {
  createSettingsStore,
  type Settings,
  type SettingsState,
} from './settings/store';
