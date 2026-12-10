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

  it('leavesMainnetOut_whenBuildHasNoMainnetAddress', async () => {
    const { availableNetworks } = await loadNetwork();

    expect(availableNetworks).toEqual(['devnet', 'testnet']);
  });
});
