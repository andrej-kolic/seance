import React from 'react';
import { fireEvent, screen, render } from '@testing-library/react';
import { ErrorDemos } from '..';
import { AppErrorBoundary } from '../../../../components/AppErrorBoundary';
import { AppErrorThrower } from '../../AppErrorThrower';

function renderInApp() {
  render(
    <AppErrorBoundary>
      <ErrorDemos />
      <AppErrorThrower />
    </AppErrorBoundary>,
  );
}

describe('ErrorDemos', () => {
  beforeEach(() => {
    // React logs every caught render error; keep the test output clean.
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('showsErrorFallbackFromThrower_whenThrowAppErrorClicked', () => {
    renderInApp();

    fireEvent.click(screen.getByRole('button', { name: 'Throw app error' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Demo error from outside the router',
    );
  });

  it('showsDemosAgain_whenTryAgainClickedAfterAppError', () => {
    renderInApp();

    fireEvent.click(screen.getByRole('button', { name: 'Throw app error' }));
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(screen.getByRole('region', { name: 'Errors' })).toBeInTheDocument();
  });
});
