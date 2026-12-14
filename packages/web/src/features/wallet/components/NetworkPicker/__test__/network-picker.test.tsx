import { render, screen, within } from '@testing-library/react';

async function renderPicker() {
  vi.resetModules();
  const { NetworkPicker } = await import('..');
  render(<NetworkPicker />);
  return within(screen.getByRole('combobox', { name: 'Network' }));
}

describe('NetworkPicker', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('marksOnlyTheMockedNetworks_whenOthersHaveARealRpc', async () => {
    vi.stubEnv('APP_REACT_RPC_URL_DEVNET', 'mock');
    vi.stubEnv('APP_REACT_RPC_URL_MAINNET', 'mock');

    const options = (await renderPicker()).getAllByRole('option');

    expect(options.map((option) => option.textContent)).toEqual([
      'Devnet (mock)',
      'Testnet',
      'Mainnet (mock)',
    ]);
  });
});
