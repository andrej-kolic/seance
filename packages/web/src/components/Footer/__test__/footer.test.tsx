import { render, screen } from '@testing-library/react';

describe('Footer', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('showsVersionEnvironmentBundlerAndSourceLink_whenRendered', async () => {
    vi.stubEnv('APP_REACT_VERSION', '1.2.3');
    vi.stubEnv('BUILD_ENVIRONMENT', 'staging');
    vi.stubEnv('BUNDLER', 'web-vite');
    // The app reads these values once, on import, so import it after setting
    // them.
    vi.resetModules();
    const { Footer } = await import('..');

    render(<Footer />);

    expect(screen.getByText('v1.2.3 · staging · web-vite')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'GitHub' })).toBeInTheDocument();
  });
});
