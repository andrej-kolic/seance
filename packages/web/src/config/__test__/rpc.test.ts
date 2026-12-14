async function loadConnections() {
  vi.resetModules();
  return (await import('../rpc')).connections;
}

describe('connections', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('mocksOnlyTheNetworkSetToMock_whenTheOtherIsAUrl', async () => {
    vi.stubEnv('APP_REACT_RPC_URL_DEVNET', 'mock');
    vi.stubEnv('APP_REACT_RPC_URL_TESTNET', 'https://rpc.example.com/testnet');

    const { devnet, testnet } = await loadConnections();

    expect(devnet).toMatchObject({ network: 'devnet', mocked: true });
    expect(testnet).toMatchObject({ network: 'testnet', mocked: false });
  });

  it('hasNoMainnet_whenItsAddressIsUnset', async () => {
    vi.stubEnv('APP_REACT_RPC_URL_MAINNET', undefined);

    expect((await loadConnections()).mainnet).toBeUndefined();
  });

  it('connectsMainnet_whenItsAddressIsSet', async () => {
    vi.stubEnv('APP_REACT_RPC_URL_MAINNET', 'https://rpc.example.com/mainnet');

    expect((await loadConnections()).mainnet).toMatchObject({
      network: 'mainnet',
      mocked: false,
    });
  });

  it('failsOnlyTheMockedNetworksCalls_whenTheMocksCodeFailsToLoad', async () => {
    vi.stubEnv('APP_REACT_RPC_URL_DEVNET', 'mock');
    vi.stubEnv('APP_REACT_RPC_URL_TESTNET', 'https://rpc.example.com/testnet');
    const loadError = new Error('Failed to fetch dynamically imported module');
    // A failed load of the mock's file, as after a redeploy, at the module
    // boundary the bundler's `import()` crosses.
    vi.doMock('@repo/core/mocks/connection', () => {
      throw loadError;
    });

    try {
      const { devnet, testnet } = await loadConnections();

      expect(devnet).toMatchObject({ network: 'devnet', mocked: true });
      // Vitest wraps a mock factory's error, with the load's as its cause.
      await expect(devnet.rpc.getSlot().send()).rejects.toHaveProperty(
        'cause',
        loadError,
      );
      expect(testnet).toMatchObject({ network: 'testnet', mocked: false });
    } finally {
      vi.doUnmock('@repo/core/mocks/connection');
    }
  });

  it('mocksMainnet_whenItsAddressIsMock', async () => {
    vi.stubEnv('APP_REACT_RPC_URL_MAINNET', 'mock');

    expect((await loadConnections()).mainnet).toMatchObject({
      network: 'mainnet',
      mocked: true,
    });
  });
});
