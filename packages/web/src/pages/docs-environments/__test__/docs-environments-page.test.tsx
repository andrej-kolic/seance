import { render, screen, within } from '@testing-library/react';

async function renderPage() {
  // The app reads these values once, on import, so import it after setting
  // them.
  vi.resetModules();
  const { EnvironmentsPage } = await import('..');
  render(<EnvironmentsPage />);
  return within(screen.getByRole('region', { name: 'Environments' }));
}

function thisBuild(page: Awaited<ReturnType<typeof renderPage>>) {
  return page
    .getAllByRole('term')
    .map((term) => [term.textContent, term.nextElementSibling?.textContent]);
}

describe('/docs/environments', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('showsStageBundlerMockedRpcsAndErrorReportingOn_whenBuiltWithDsn', async () => {
    vi.stubEnv('BUILD_ENVIRONMENT', 'development');
    vi.stubEnv('BUNDLER', 'web-rspack');
    vi.stubEnv('APP_REACT_RPC_URL_DEVNET', 'mock');
    vi.stubEnv('APP_REACT_RPC_URL_TESTNET', 'mock');
    vi.stubEnv('APP_REACT_RPC_URL_MAINNET', 'mock');
    vi.stubEnv('PROD', true);
    vi.stubEnv('APP_REACT_SENTRY_DSN', 'https://key@o0.ingest.sentry.io/0');

    const page = await renderPage();

    expect(thisBuild(page)).toEqual([
      ['Stage', 'development'],
      ['Bundler', 'web-rspack'],
      ['Devnet RPC', 'Mocked in the browser'],
      ['Testnet RPC', 'Mocked in the browser'],
      ['Mainnet RPC', 'Mocked in the browser'],
      ['Error reporting', 'On'],
    ]);
    expect(page.queryByText(/ingest\.sentry\.io/)).not.toBeInTheDocument();
  });

  it('showsRpcUrlsMainnetNotListedAndErrorReportingOff_whenBuiltWithoutDsn', async () => {
    vi.stubEnv('APP_REACT_RPC_URL_DEVNET', 'https://api.devnet.solana.com');
    vi.stubEnv('APP_REACT_RPC_URL_TESTNET', 'https://api.testnet.solana.com');
    vi.stubEnv('APP_REACT_RPC_URL_MAINNET', '');
    vi.stubEnv('PROD', true);
    vi.stubEnv('APP_REACT_SENTRY_DSN', '');

    const page = await renderPage();

    expect(thisBuild(page)).toEqual(
      expect.arrayContaining([
        ['Devnet RPC', 'https://api.devnet.solana.com'],
        ['Testnet RPC', 'https://api.testnet.solana.com'],
        ['Mainnet RPC', 'Not listed'],
        ['Error reporting', 'Off'],
      ]),
    );
  });

  it('listsEachStageWithItsAddress_andMarksNone_whenServedFromElsewhere', async () => {
    const page = await renderPage();

    const rows = page
      .getAllByRole('row')
      .slice(1)
      .map((row) =>
        within(row)
          .getAllByRole('cell')
          .map((cell) => cell.textContent),
      );
    expect(rows.map(([stage, address]) => [stage, address])).toEqual([
      ['production', 'seance.andrejkolic.com'],
      ['staging', 'seance-staging.andrejkolic.com'],
      ['development', 'seance-dev.andrejkolic.com'],
    ]);
    expect(
      page.getByRole('link', { name: 'seance-staging.andrejkolic.com' }),
    ).toHaveAttribute('href', 'https://seance-staging.andrejkolic.com');
  });
});
