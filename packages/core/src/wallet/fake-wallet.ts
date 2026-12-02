/**
 * A fake Wallet Standard wallet, so tests connect a wallet without the Phantom
 * extension: unit tests call `installFakeWallet`, E2E tests pass it to
 * `page.addInitScript`. Browser-only, like `../mocks/msw-browser.ts`: it uses
 * the page's events, so neither the app nor Node code may import it.
 * Why Wallet Standard:
 * docs/decisions/0030-wallets-connect-through-kit-plugin-wallet.md
 */

import { address as toAddress, getAddressEncoder } from '@solana/kit';

/** The fake wallet's only account. */
export const FAKE_ACCOUNT = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM';

/**
 * `FAKE_ACCOUNT`'s public key, as numbers: `page.addInitScript` can't pass a
 * `Uint8Array`.
 */
export const FAKE_ACCOUNT_PUBLIC_KEY = [
  ...getAddressEncoder().encode(toAddress(FAKE_ACCOUNT)),
];

/** The fake wallet's name, as the Connect button shows it. */
export const FAKE_WALLET_NAME = 'Fake Phantom';

// Type-only: the function below references none of these, so it stays
// self-contained for `page.addInitScript`.
import type {
  WalletAccount,
  WalletWithFeatures,
  WindowAppReadyEventAPI,
  WindowRegisterWalletEventCallback,
} from '@wallet-standard/base';

import type {
  StandardConnectFeature,
  StandardDisconnectFeature,
  StandardEventsFeature,
  StandardEventsListeners,
} from '@wallet-standard/features';

type FakeWalletOptions = {
  address: string;
  /** The address's 32 bytes; wallets give both, and must keep them matched. */
  publicKey: readonly number[];
  name: string;
  /** Refuse every connect, as when the user clicks Cancel in Phantom. */
  refuseConnect?: boolean;
  /** Approve every connect but share no account. */
  shareNoAccount?: boolean;
  /** Fail every disconnect. */
  refuseDisconnect?: boolean;
  /** Leave out `standard:disconnect`, which the standard makes optional. */
  canDisconnect?: boolean;
};

/**
 * Announces the wallet to the page the way Phantom does. It starts with no
 * account, like a real wallet, and connects without asking, unless
 * `refuseConnect`. Returns a function that removes it.
 *
 * Uses nothing from outside its own body: `page.addInitScript` sends only the
 * function's source to the page. Defaults may not use the constants above.
 */
export function installFakeWallet({
  address,
  publicKey,
  name,
  refuseConnect = false,
  shareNoAccount = false,
  refuseDisconnect = false,
  canDisconnect = true,
}: FakeWalletOptions): () => void {
  const listeners = new Set<StandardEventsListeners['change']>();
  let accounts: readonly WalletAccount[] = [];

  const setAccounts = (next: readonly WalletAccount[]) => {
    accounts = next;
    for (const listener of listeners) listener({ accounts });
  };

  // Every network, so the wallet stays listed whichever one the page picks.
  const account: WalletAccount = {
    address,
    publicKey: new Uint8Array(publicKey),
    chains: ['solana:devnet', 'solana:testnet', 'solana:mainnet'],
    features: [],
  };

  const connectFeature = {
    'standard:connect': {
      version: '1.0.0',
      connect: async () => {
        if (refuseConnect) throw new Error('User rejected the request.');
        if (!shareNoAccount) setAccounts([account]);
        return { accounts };
      },
    },
  } satisfies StandardConnectFeature;

  const disconnectFeature = {
    'standard:disconnect': {
      version: '1.0.0',
      disconnect: async () => {
        if (refuseDisconnect) throw new Error('The wallet is not responding.');
        setAccounts([]);
      },
    },
  } satisfies StandardDisconnectFeature;

  const eventsFeature = {
    'standard:events': {
      version: '1.0.0',
      on: (_event, listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    },
  } satisfies StandardEventsFeature;

  const wallet = {
    version: '1.0.0',
    name,
    icon: 'data:image/svg+xml;base64,PHN2Zy8+',
    chains: ['solana:devnet', 'solana:testnet', 'solana:mainnet'],

    get accounts() {
      return accounts;
    },

    features: {
      ...connectFeature,
      ...eventsFeature,
      ...(canDisconnect ? disconnectFeature : {}),
    },
  } satisfies WalletWithFeatures<
    StandardConnectFeature & StandardEventsFeature
  >;

  // What `registerWallet` from `@wallet-standard/wallet` does: announce now,
  // and again when the page's wallet registry starts. Copied, because the
  // init script can't import it.
  let unregister: (() => void) | undefined;

  const announce: WindowRegisterWalletEventCallback = (registry) => {
    unregister = registry.register(wallet);
  };

  // Core's types have no `Window`, so the app-ready event arrives as a plain
  // `Event`; check its `detail` before using it.
  // oxlint-disable-next-line unicorn/consistent-function-scoping -- moving it out breaks addInitScript
  const isRegistry = (detail: unknown): detail is WindowAppReadyEventAPI =>
    typeof detail === 'object' && detail !== null && 'register' in detail;

  const onAppReady = (event: Event) => {
    if ('detail' in event && isRegistry(event.detail)) announce(event.detail);
  };

  globalThis.dispatchEvent(
    Object.assign(new Event('wallet-standard:register-wallet'), {
      detail: announce,
    }),
  );

  globalThis.addEventListener('wallet-standard:app-ready', onAppReady);

  return () => {
    globalThis.removeEventListener('wallet-standard:app-ready', onAppReady);
    unregister?.();
  };
}
