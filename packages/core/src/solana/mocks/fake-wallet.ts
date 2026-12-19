/**
 * A fake Wallet Standard wallet, so tests and builds that mock the RPC connect
 * a wallet without the Phantom extension: unit tests call `installFakeWallet`,
 * E2E tests pass it to `page.addInitScript`, and the app installs it as the
 * "Demo wallet" only beside the mocked RPC (`app/optional-features.ts`), so
 * production never ships it. `installFakeWallet` runs only in a page, since
 * it uses the page's events; `createFakeWalletKey` also runs in Node, where
 * E2E makes the key.
 * Why Wallet Standard:
 * docs/decisions/0004-wallets-connect-through-kit-plugin-wallet.md
 * Why a new key for each test:
 * docs/decisions/0006-test-wallet-signs-with-a-new-key-per-test.md
 */

import { getAddressDecoder } from '@solana/kit';

/** The fake wallet's name, as the Connect button shows it. */
export const FAKE_WALLET_NAME = 'Demo wallet';

/**
 * The fake wallet's account key, as numbers: `page.addInitScript` can't pass a
 * `Uint8Array`.
 */
export interface FakeWalletKey {
  address: string;
  /** The address's 32 bytes; wallets give both. */
  publicKey: readonly number[];
  /** The secret key in PKCS #8 form, which `crypto.subtle` imports. */
  secretKey: readonly number[];
}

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

/**
 * The app's "Demo wallet" key, the same in every build and every load, so a
 * saved connection reconnects to the same address after a reload without the
 * page storing a secret key. Anyone can read it here, so the app lists the
 * wallet only on the networks the mocked RPC answers, where nothing is real.
 * Why: docs/decisions/0016-demo-wallet-fixed-key-on-mocked-networks.md
 */
export const DEMO_WALLET_KEY: FakeWalletKey = {
  address: '4ShJJwvXHBTdmhCMuqGv5UJQBvtkXQ2NM9Q8UYDGhW98',
  publicKey: [
    51, 40, 37, 135, 73, 68, 205, 240, 22, 37, 177, 206, 1, 137, 171, 229, 16,
    17, 147, 54, 135, 193, 110, 174, 41, 115, 175, 43, 184, 161, 38, 219,
  ],
  secretKey: [
    48, 46, 2, 1, 0, 48, 5, 6, 3, 43, 101, 112, 4, 34, 4, 32, 196, 64, 161, 178,
    167, 205, 148, 95, 112, 213, 194, 18, 38, 148, 69, 78, 42, 95, 83, 244, 94,
    212, 198, 175, 233, 122, 76, 246, 146, 224, 23, 216,
  ],
};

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
  SolanaSignTransactionFeature,
  SolanaSignTransactionInput,
} from '@solana/wallet-standard-features';

import type {
  StandardConnectFeature,
  StandardDisconnectFeature,
  StandardEventsFeature,
  StandardEventsListeners,
} from '@wallet-standard/features';
import type { SolanaChain } from '@solana/wallet-standard-chains';

interface FakeWalletOptions {
  key: FakeWalletKey;
  name: string;
  /** Refuse every connect, as when the user clicks Cancel in Phantom. */
  refuseConnect?: boolean;
  /**
   * Wait for this before answering a connect, as Phantom waits for the user. If
   * it rejects, the connect fails with its error.
   */
  connectAnswer?: Promise<void>;
  /** Approve every connect but share no account. */
  shareNoAccount?: boolean;
  /**
   * Approve every connect but share an account whose public key does not
   * match its address, which `@solana/kit-plugin-wallet` drops.
   */
  shareForgedAccount?: boolean;
  /** Fail every disconnect. */
  refuseDisconnect?: boolean;
  /** Leave out `standard:disconnect`, which the standard makes optional. */
  canDisconnect?: boolean;
  /**
   * Refuse every message and transaction signature, as when the user clicks
   * Cancel in Phantom.
   */
  refuseSign?: boolean;
  /** Leave out `solana:signMessage`, which a wallet may not offer. */
  canSignMessages?: boolean;
  /** Leave out `solana:signTransaction`, as a read-only wallet does. */
  canSignTransactions?: boolean;
  /**
   * The networks the wallet accepts, such as `['solana:devnet']`; the page
   * lists it only on those. Every network by default.
   */
  chains?: readonly SolanaChain[];
  /**
   * Called at install with a function that switches the connected wallet to
   * another account, as picking one in Phantom does. The wallet can't sign with
   * that account: it holds only `key`.
   */
  onInstall?: (switchAccount: (next: FakeWalletKey) => void) => void;
}

/**
 * Announces the wallet to the page the way Phantom does. It starts with no
 * account, like a real wallet, and connects and signs messages and
 * transactions with `key` without asking, unless `refuseConnect` or
 * `refuseSign`. Returns a function that removes it.
 *
 * Uses nothing from outside its own body: `page.addInitScript` sends only the
 * function's source to the page. Defaults may not use the constants above.
 */
export function installFakeWallet({
  key,
  name,
  refuseConnect = false,
  connectAnswer,
  shareNoAccount = false,
  shareForgedAccount = false,
  refuseDisconnect = false,
  canDisconnect = true,
  refuseSign = false,
  canSignMessages = true,
  canSignTransactions = true,
  chains = ['solana:devnet', 'solana:testnet', 'solana:mainnet'],
  onInstall,
}: FakeWalletOptions): () => void {
  const listeners = new Set<StandardEventsListeners['change']>();
  let accounts: readonly WalletAccount[] = [];

  const setAccounts = (next: readonly WalletAccount[]) => {
    accounts = next;
    for (const listener of listeners) listener({ accounts });
  };

  const account: WalletAccount = {
    address: key.address,
    publicKey: new Uint8Array(key.publicKey),
    chains,
    features: [
      ...(canSignMessages ? ['solana:signMessage' as const] : []),
      ...(canSignTransactions ? ['solana:signTransaction' as const] : []),
    ],
  };

  onInstall?.((next) =>
    setAccounts([
      {
        ...account,
        address: next.address,
        publicKey: new Uint8Array(next.publicKey),
      },
    ]),
  );

  // Imported on the first signature, not here: a page without
  // `crypto.subtle`, such as `about:blank`, also runs the init script.
  let signingKey: Promise<CryptoKey> | undefined;

  const signBytes = async (signer: WalletAccount, bytes: Uint8Array) => {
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
      new Uint8Array(bytes),
    );
    return new Uint8Array(signature);
  };

  const sign = async ({
    account: signer,
    message,
  }: SolanaSignMessageInput) => ({
    signedMessage: message,
    signature: await signBytes(signer, message),
  });

  // A wire transaction is its signature count (a compact-u16: 7 bits a byte,
  // high bit set when another byte follows), 64 bytes per signature, then the
  // message. The wallet signs as the fee payer, whose signature comes first:
  // the page's sends have no other signer.
  const signTransaction = async ({
    account: signer,
    transaction,
  }: SolanaSignTransactionInput) => {
    let count = 0;
    let offset = 0;
    for (let shift = 0; ; shift += 7) {
      const byte = transaction[offset++] ?? 0;
      count |= (byte & 0x7f) << shift;
      if (byte < 0x80) break;
    }
    if (count === 0) throw new Error('The transaction needs no signature.');
    const signature = await signBytes(
      signer,
      transaction.subarray(offset + 64 * count),
    );
    const signedTransaction = new Uint8Array(transaction);
    signedTransaction.set(signature, offset);
    return { signedTransaction };
  };

  const connectFeature = {
    'standard:connect': {
      version: '1.0.0',
      connect: async () => {
        // Awaiting `undefined` would still answer later, and tests that act
        // right after a connect would reach the page before it connects.
        if (connectAnswer) await connectAnswer;
        if (refuseConnect) throw new Error('User rejected the request.');
        if (shareForgedAccount) {
          setAccounts([{ ...account, publicKey: new Uint8Array(32) }]);
        } else if (!shareNoAccount) {
          setAccounts([account]);
        }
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

  const signTransactionFeature = {
    'solana:signTransaction': {
      version: '1.0.0',
      supportedTransactionVersions: ['legacy', 0],
      signTransaction: async (...inputs) => {
        if (refuseSign) throw new Error('User rejected the request.');
        return Promise.all(inputs.map(signTransaction));
      },
    },
  } satisfies SolanaSignTransactionFeature;

  const eventsFeature = {
    'standard:events': {
      version: '1.0.0',
      on: (_event, listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    },
  } satisfies StandardEventsFeature;

  // A white ghost on purple, made here because `page.addInitScript` sends only
  // this function to the page.
  const icon = `data:image/svg+xml;base64,${btoa(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#7c3aed"/><path d="M6 19v-8a6 6 0 0 1 12 0v8l-2-2-2 2-2-2-2 2-2-2z" fill="#fff"/><circle cx="10" cy="11" r="1.2"/><circle cx="14" cy="11" r="1.2"/></svg>',
  )}` as const;

  const wallet = {
    version: '1.0.0',
    name,
    icon,
    chains,

    get accounts() {
      return accounts;
    },

    features: {
      ...connectFeature,
      ...eventsFeature,
      ...(canSignMessages ? signMessageFeature : {}),
      ...(canSignTransactions ? signTransactionFeature : {}),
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
