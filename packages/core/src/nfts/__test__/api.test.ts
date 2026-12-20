import {
  address,
  isSolanaError,
  SOLANA_ERROR__JSON_RPC__METHOD_NOT_FOUND,
  SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR,
} from '@solana/kit';
import { http, HttpResponse } from 'msw';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';
import { ZodError } from 'zod';
import { createServer } from '../../mocks/msw-node';
import { getNfts } from '../api';
import { resetNfts } from '../mocks';
import { failRpcMethod } from '../../mocks/handlers';
import { realConnection } from '../../solana/connection';

const RPC_URL = 'http://localhost/rpc/devnet';
const TESTNET_RPC_URL = 'http://localhost/rpc/testnet';
const DEVNET = realConnection('devnet', RPC_URL);
const TESTNET = realConnection('testnet', TESTNET_RPC_URL);
const ACCOUNT = address('9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM');
const server = createServer({
  rpcUrls: { devnet: RPC_URL, testnet: TESTNET_RPC_URL },
});

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => resetNfts());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('getNfts', () => {
  it('returnsTheSampleNfts_withSpamFlaggedAndUnsafeImagesLeftOut', async () => {
    const { nfts, hasNextPage } = await getNfts(DEVNET, ACCOUNT, 1);

    expect(nfts).toHaveLength(24);
    expect(
      nfts
        .slice(0, 4)
        .map(({ name, image, collection, compressed, likelySpam }) => ({
          name,
          hasImage: image !== null,
          collection,
          compressed,
          likelySpam,
        })),
    ).toEqual([
      {
        name: 'Séance Ghost #1',
        hasImage: true,
        collection: 'Séance Ghosts',
        compressed: false,
        likelySpam: false,
      },
      {
        name: 'Séance Ghost #2',
        hasImage: true,
        collection: 'Séance Ghosts',
        compressed: true,
        likelySpam: false,
      },
      {
        name: 'Candle',
        hasImage: false,
        collection: null,
        compressed: false,
        likelySpam: false,
      },
      {
        name: 'Airdrop Pass',
        hasImage: true,
        collection: null,
        compressed: true,
        likelySpam: true,
      },
    ]);
    expect(hasNextPage).toBe(true);
  });

  it('pagesBy24_andSaysWhenThereMayBeANextPage', async () => {
    resetNfts({
      [ACCOUNT]: Array.from({ length: 25 }, (_, i) => ({ name: `#${i}` })),
    });

    const first = await getNfts(DEVNET, ACCOUNT, 1);
    const second = await getNfts(DEVNET, ACCOUNT, 2);

    expect(first.nfts).toHaveLength(24);
    expect(first.hasNextPage).toBe(true);
    expect(second.nfts.map(({ name }) => name)).toEqual(['#24']);
    expect(second.hasNextPage).toBe(false);
  });

  it('returnsNoNfts_forAnAccountWithNone', async () => {
    resetNfts({ [ACCOUNT]: [] });

    expect(await getNfts(DEVNET, ACCOUNT, 1)).toEqual({
      nfts: [],
      hasNextPage: false,
    });
  });

  it('sendsOneNamedParamsObject', async () => {
    let body: unknown;
    server.use(
      http.post(RPC_URL, async ({ request }) => {
        body = await request.clone().json();
      }),
    );

    await getNfts(DEVNET, ACCOUNT, 2);

    expect(body).toMatchObject({
      method: 'getAssetsByOwner',
      params: {
        ownerAddress: ACCOUNT,
        page: 2,
        limit: 24,
        options: { showCollectionMetadata: true },
      },
    });
  });

  it('throwsMethodNotFound_onTestnet', async () => {
    const error = await getNfts(TESTNET, ACCOUNT, 1).catch(
      (caught: unknown) => caught,
    );

    expect(isSolanaError(error, SOLANA_ERROR__JSON_RPC__METHOD_NOT_FOUND)).toBe(
      true,
    );
  });

  it('throws_whenTheRpcRepliesWithAnHttpError', async () => {
    server.use(failRpcMethod(RPC_URL, 'getAssetsByOwner'));

    const error = await getNfts(DEVNET, ACCOUNT, 1).catch(
      (caught: unknown) => caught,
    );

    expect(isSolanaError(error, SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR)).toBe(
      true,
    );
  });

  it('throws_whenTheReplyIsNotAPageOfAssets', async () => {
    server.use(
      http.post(
        RPC_URL,
        () =>
          HttpResponse.json({ jsonrpc: '2.0', id: 0, result: { items: 'x' } }),
        { once: true },
      ),
    );

    await expect(getNfts(DEVNET, ACCOUNT, 1)).rejects.toThrow(ZodError);
  });
});
