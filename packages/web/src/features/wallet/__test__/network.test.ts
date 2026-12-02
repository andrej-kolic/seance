async function loadNetwork() {
  vi.resetModules();
  return import('../network');
}

afterEach(() => vi.unstubAllEnvs());

describe('availableNetworks', () => {
  it('listsMainnetLast_whenBuildHasMainnetAddress', async () => {
    vi.stubEnv('APP_REACT_RPC_URL_MAINNET', 'https://rpc.example.com/mainnet');

    const { availableNetworks } = await loadNetwork();

    expect(availableNetworks).toEqual(['devnet', 'testnet', 'mainnet']);
  });
});

describe('networkFor', () => {
  it('returnsSavedNetworkAndItsAddress_whenBuildHasMainnetAddress', async () => {
    vi.stubEnv('APP_REACT_RPC_URL_MAINNET', 'https://rpc.example.com/mainnet');

    const { networkFor } = await loadNetwork();

    expect(networkFor('mainnet')).toEqual({
      network: 'mainnet',
      rpcUrl: 'https://rpc.example.com/mainnet',
    });
  });

  it('returnsDevnet_whenBuildHasNoAddressForSavedNetwork', async () => {
    const { networkFor } = await loadNetwork();

    expect(networkFor('mainnet')).toEqual({
      network: 'devnet',
      rpcUrl: 'http://localhost/rpc/devnet',
    });
  });
});
