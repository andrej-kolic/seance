/**
 * A fake Wallet Standard wallet, so tests connect a wallet without the Phantom
 * extension: unit tests call `installFakeWallet`, E2E tests pass it to
 * `page.addInitScript`. The app may not import it. `installFakeWallet` runs
 * only in a page, like `../mocks/msw-browser.ts`, since it uses the page's
 * events; `createFakeWalletKey` also runs in Node, where E2E makes the key.
 * Why Wallet Standard:
 * docs/decisions/0004-wallets-connect-through-kit-plugin-wallet.md
 * Why a new key for each test:
 * docs/decisions/0006-test-wallet-signs-with-a-new-key-per-test.md
 */

import { getAddressDecoder } from '@solana/kit';

/** The fake wallet's name, as the Connect button shows it. */
export const FAKE_WALLET_NAME = 'Fake Phantom';

/**
 * The fake wallet's account key, as numbers: `page.addInitScript` can't pass a
 * `Uint8Array`.
 */
export type FakeWalletKey = {
  address: string;
  /** The address's 32 bytes; wallets give both. */
  publicKey: readonly number[];
  /** The secret key in PKCS #8 form, which `crypto.subtle` imports. */
  secretKey: readonly number[];
};

/**
 * A new Ed25519 key for the fake wallet. Runs in Node and in a secure page
 * (`localhost`, not `about:blank`): both have `crypto.subtle`.
 */
export async function createFakeWalletKey(): Promise<FakeWalletKey> {
  const { publicKey, privateKey } = await crypto.subtle.generateKey(
    'Ed25519',
    true,
    ['sign', 'verify'],
  );
  const publicBytes = new Uint8Array(
    await crypto.subtle.exportKey('raw', publicKey),
  );
  const secretBytes = new Uint8Array(
    await crypto.subtle.exportKey('pkcs8', privateKey),
  );
  return {
    address: getAddressDecoder().decode(publicBytes),
    publicKey: [...publicBytes],
    secretKey: [...secretBytes],
  };
}

// Type-only: the function below references none of these, so it stays
// self-contained for `page.addInitScript`.
import type {
  WalletAccount,
  WalletWithFeatures,
  WindowAppReadyEventAPI,
  WindowRegisterWalletEventCallback,
} from '@wallet-standard/base';

import type {
  SolanaSignMessageFeature,
  SolanaSignMessageInput,
} from '@solana/wallet-standard-features';

import type {
  StandardConnectFeature,
  StandardDisconnectFeature,
  StandardEventsFeature,
  StandardEventsListeners,
} from '@wallet-standard/features';

type FakeWalletOptions = {
  key: FakeWalletKey;
  name: string;
  /** Refuse every connect, as when the user clicks Cancel in Phantom. */
  refuseConnect?: boolean;
  /** Approve every connect but share no account. */
  shareNoAccount?: boolean;
  /** Fail every disconnect. */
  refuseDisconnect?: boolean;
  /** Leave out `standard:disconnect`, which the standard makes optional. */
  canDisconnect?: boolean;
  /** Refuse every signature, as when the user clicks Cancel in Phantom. */
  refuseSign?: boolean;
  /** Leave out `solana:signMessage`, which a wallet may not offer. */
  canSignMessages?: boolean;
};

/**
 * Announces the wallet to the page the way Phantom does. It starts with no
 * account, like a real wallet, and connects and signs messages with `key`
 * without asking, unless `refuseConnect` or `refuseSign`. Returns a function
 * that removes it.
 *
 * Uses nothing from outside its own body: `page.addInitScript` sends only the
 * function's source to the page. Defaults may not use the constants above.
 */
export function installFakeWallet({
  key,
  name,
  refuseConnect = false,
  shareNoAccount = false,
  refuseDisconnect = false,
  canDisconnect = true,
  refuseSign = false,
  canSignMessages = true,
}: FakeWalletOptions): () => void {
  const listeners = new Set<StandardEventsListeners['change']>();
  let accounts: readonly WalletAccount[] = [];

  const setAccounts = (next: readonly WalletAccount[]) => {
    accounts = next;
    for (const listener of listeners) listener({ accounts });
  };

  // Every network, so the wallet stays listed whichever one the page picks.
  const account: WalletAccount = {
    address: key.address,
    publicKey: new Uint8Array(key.publicKey),
    chains: ['solana:devnet', 'solana:testnet', 'solana:mainnet'],
    features: canSignMessages ? ['solana:signMessage'] : [],
  };

  // Imported on the first signature, not here: a page without
  // `crypto.subtle`, such as `about:blank`, also runs the init script.
  let signingKey: Promise<CryptoKey> | undefined;

  const sign = async ({ account: signer, message }: SolanaSignMessageInput) => {
    if (signer.address !== account.address) {
      throw new Error('The wallet has no such account.');
    }
    signingKey ??= crypto.subtle.importKey(
      'pkcs8',
      new Uint8Array(key.secretKey),
      'Ed25519',
      false,
      ['sign'],
    );
    // A copy: `crypto.subtle` refuses bytes that may sit on shared memory.
    const signature = await crypto.subtle.sign(
      'Ed25519',
      await signingKey,
      new Uint8Array(message),
    );
    return { signedMessage: message, signature: new Uint8Array(signature) };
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

  const signMessageFeature = {
    'solana:signMessage': {
      version: '1.1.0',
      signMessage: async (...inputs) => {
        if (refuseSign) throw new Error('User rejected the request.');
        return Promise.all(inputs.map(sign));
      },
    },
  } satisfies SolanaSignMessageFeature;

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
      ...(canSignMessages ? signMessageFeature : {}),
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
