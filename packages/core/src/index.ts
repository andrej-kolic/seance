/**
 * Logic shared by every client: API functions, models and stores.
 * Plain TypeScript with no React, DOM or Node APIs, so a web app, mobile app,
 * CLI or MCP server can use it.
 */

export { getBalance } from './wallet/api';
export {
  createSettingsStore,
  type Settings,
  type SettingsState,
} from './settings/store';
